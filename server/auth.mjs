// Based Christmas 2026 — X (Twitter) authentication API, attached to the project's own
// HTTP server (server/static-server.mjs) on the same origin as the site.
//
// Flow: OAuth 2.0 Authorization Code + PKCE (S256), confidential web app.
//   GET  /api/auth/x/login      -> 302 to x.com/i/oauth2/authorize (state + PKCE stored server-side)
//   GET  /api/auth/x/callback   -> verifies state, exchanges the code, reads the profile ONCE,
//                                  stores it (SQLite), creates a persistent session, 302 back to /
//   GET  /api/auth/me           -> session cookie -> stored user (NO X API call)
//   POST /api/auth/logout       -> revokes the session and clears the cookie
//   POST /api/auth/delete       -> deletes the user, sessions and cached avatar ("delete my data")
//   GET  /api/avatar/:id        -> same-origin cached profile image (needed for a clean canvas export)
//
// Cost / privacy rules baked in:
//   • the X API is only contacted during an explicit login/callback (token exchange + one
//     GET /2/users/me). Returning visitors with a valid session never trigger any X call;
//     page loads, Passport, characters, wishes and the snapshot only read the local session.
//   • no background refresh, no automatic retries; rate limits / missing credits surface as clear
//     error codes instead of loops.
//   • the access token is used in memory for the single profile lookup and is never stored.
//   • only id, display name, username, profile image URL, retrieval timestamp and the passport
//     number are stored. No email, no posting, no follow, no DM scopes are requested.
//   • the client secret lives in a backend env file only and is never logged or returned.

import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createCommunity } from './community.mjs'

const SESSION_COOKIE = 'bc_session'
const STATE_COOKIE = 'bc_oauth_state'
const SESSION_TTL_MS = 180 * 24 * 3600 * 1000 // 180 days, persistent login
const STATE_TTL_MS = 10 * 60 * 1000
const TOUCH_INTERVAL_MS = 3600 * 1000
const PASSPORT_START = 100000 // first real passport number: BC26-100001 (sample uses BC26-000001)
const MAX_AVATAR_BYTES = 4 * 1024 * 1024
const X_TIMEOUT_MS = 10_000
const SCOPES = ['users.read', 'tweet.read']
const USER_AGENT = 'BasedChristmas2026/1.0 (+https://basedchristmas.fun)'

function b64url(buf) {
  return Buffer.from(buf).toString('base64url')
}
function sha256hex(v) {
  return crypto.createHash('sha256').update(v).digest('hex')
}
function safeEqual(a, b) {
  const ab = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  return ab.length === bb.length && ab.length > 0 && crypto.timingSafeEqual(ab, bb)
}
function parseCookies(req) {
  const out = {}
  const raw = req.headers.cookie
  if (!raw) return out
  for (const part of String(raw).split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (k) out[k] = v
  }
  return out
}
function cookie(name, value, { maxAge, path: p = '/', secure = true } = {}) {
  const parts = [`${name}=${value}`, `Path=${p}`, 'HttpOnly', 'SameSite=Lax']
  if (typeof maxAge === 'number') parts.push(`Max-Age=${Math.max(0, Math.floor(maxAge))}`)
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function createAuth(options = {}) {
  const publicOrigin = String(options.publicOrigin || 'https://basedchristmas.fun').replace(/\/+$/, '')
  const cfg = {
    publicOrigin,
    redirectUri: options.redirectUri || `${publicOrigin}/api/auth/x/callback`,
    clientId: String(options.clientId || ''),
    clientSecret: String(options.clientSecret || ''),
    apiBase: String(options.apiBase || 'https://api.x.com').replace(/\/+$/, ''),
    authorizeBase: String(options.authorizeBase || 'https://x.com').replace(/\/+$/, ''),
    dataDir: options.dataDir || path.join(process.cwd(), 'data'),
    secureCookies: options.secureCookies !== false,
    fetchImpl: options.fetchImpl || globalThis.fetch,
    // test-only: extra allowed origin for profile images (never set in production)
    avatarOrigin: String(options.avatarOrigin || '').replace(/\/+$/, ''),
  }
  const avatarAllowed = (u) => /^https:\/\/(pbs|abs)\.twimg\.com\//i.test(u) || (!!cfg.avatarOrigin && u.startsWith(cfg.avatarOrigin + '/'))
  const avatarDir = path.join(cfg.dataDir, 'avatars')
  const dbFile = path.join(cfg.dataDir, 'auth.sqlite3')
  const state = { db: null, initError: null, statements: {}, inflightAvatars: new Map() }

  function json(res, status, body, extra = {}) {
    const text = JSON.stringify(body)
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(text),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...extra,
    })
    res.end(text)
  }
  function redirect(res, location, cookies = [], extra = {}) {
    const headers = { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...extra }
    if (cookies.length) headers['Set-Cookie'] = cookies
    res.writeHead(302, headers)
    res.end()
  }
  function backHome(res, params, cookies = []) {
    const q = new URLSearchParams(params).toString()
    redirect(res, `${cfg.publicOrigin}/${q ? `?${q}` : ''}`, cookies)
  }
  function clearCookie(name, p = '/') {
    return cookie(name, '', { maxAge: 0, path: p, secure: cfg.secureCookies })
  }

  function init() {
    if (state.db || state.initError) return state.db
    try {
      fs.mkdirSync(avatarDir, { recursive: true, mode: 0o750 })
      // node:sqlite is built into Node 22 — no external dependency, no global install.
      const { DatabaseSync } = requireSqlite()
      const db = new DatabaseSync(dbFile)
      db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;')
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          x_user_id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          username TEXT NOT NULL,
          profile_image_url TEXT NOT NULL,
          profile_image_type TEXT,
          profile_fetched_at INTEGER NOT NULL,
          passport_number TEXT NOT NULL UNIQUE,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS counters (
          name TEXT PRIMARY KEY,
          value INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          x_user_id TEXT NOT NULL REFERENCES users(x_user_id) ON DELETE CASCADE,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL,
          last_seen_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_user ON sessions(x_user_id);
        CREATE TABLE IF NOT EXISTS oauth_states (
          state_hash TEXT PRIMARY KEY,
          verifier TEXT NOT NULL,
          update_profile INTEGER NOT NULL DEFAULT 0,
          expires_at INTEGER NOT NULL
        );
      `)
      state.db = db
      return db
    } catch (err) {
      state.initError = err
      console.error('[auth] database unavailable:', err.code || err.message)
      return null
    }
  }

  // Load node:sqlite lazily so static serving still works on runtimes without it.
  let sqliteModule
  function requireSqlite() {
    if (!sqliteModule) sqliteModule = process.getBuiltinModule ? process.getBuiltinModule('node:sqlite') : null
    if (!sqliteModule) {
      sqliteModule = createRequire(import.meta.url)('node:sqlite')
    }
    return sqliteModule
  }

  function db() {
    return init()
  }

  function prune() {
    const now = Date.now()
    try {
      state.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
      state.db.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').run(now)
    } catch {
      /* non-fatal */
    }
  }

  function publicUser(row) {
    const v = Number(row.profile_fetched_at || 0)
    return {
      id: row.x_user_id,
      name: row.name,
      username: row.username,
      avatarUrl: `/api/avatar/${encodeURIComponent(row.x_user_id)}?v=${v}`,
      number: row.passport_number,
      profileUpdatedAt: v,
    }
  }

  function getSession(req) {
    const token = parseCookies(req)[SESSION_COOKIE]
    if (!token || !/^[A-Za-z0-9_-]{30,80}$/.test(token)) return null
    const hash = sha256hex(token)
    const row = state.db
      .prepare(
        `SELECT s.token_hash, s.expires_at, s.last_seen_at, u.x_user_id, u.name, u.username, u.profile_fetched_at, u.passport_number
         FROM sessions s JOIN users u ON u.x_user_id = s.x_user_id WHERE s.token_hash = ?`,
      )
      .get(hash)
    if (!row) return null
    const now = Date.now()
    if (row.expires_at <= now) {
      state.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash)
      return null
    }
    if (now - row.last_seen_at > TOUCH_INTERVAL_MS) {
      try {
        state.db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(now, hash)
      } catch {
        /* non-fatal */
      }
    }
    return { tokenHash: hash, user: row }
  }

  function createSession(xUserId) {
    const token = b64url(crypto.randomBytes(32))
    const now = Date.now()
    state.db
      .prepare('INSERT INTO sessions (token_hash, x_user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .run(sha256hex(token), xUserId, now, now + SESSION_TTL_MS, now)
    prune()
    return cookie(SESSION_COOKIE, token, { maxAge: SESSION_TTL_MS / 1000, path: '/', secure: cfg.secureCookies })
  }

  function allocatePassportNumber() {
    const d = state.db
    d.exec('BEGIN IMMEDIATE')
    try {
      const cur = d.prepare('SELECT value FROM counters WHERE name = ?').get('passport')
      let next
      if (!cur) {
        next = PASSPORT_START + 1
        d.prepare('INSERT INTO counters (name, value) VALUES (?, ?)').run('passport', next)
      } else {
        next = Number(cur.value) + 1
        d.prepare('UPDATE counters SET value = ? WHERE name = ?').run(next, 'passport')
      }
      d.exec('COMMIT')
      return `BC26-${String(next).padStart(6, '0')}`
    } catch (err) {
      try {
        d.exec('ROLLBACK')
      } catch {
        /* ignore */
      }
      throw err
    }
  }

  function isSameOrigin(req) {
    const origin = req.headers.origin
    if (origin) return origin === cfg.publicOrigin
    const ref = req.headers.referer
    if (ref) {
      try {
        return new URL(ref).origin === cfg.publicOrigin
      } catch {
        return false
      }
    }
    const sfs = req.headers['sec-fetch-site']
    if (sfs) return sfs === 'same-origin' || sfs === 'none'
    return false
  }

  function drain(req, limit = 8192) {
    return new Promise((resolve) => {
      let size = 0
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > limit) req.destroy()
      })
      req.on('end', () => resolve())
      req.on('error', () => resolve())
    })
  }

  // Persistent community data (ornaments, featured association, wishes, stats).
  const community = createCommunity({ getDb: () => state.db, getSession, isSameOrigin, drain, json })

  async function fetchJson(url, init) {
    const res = await cfg.fetchImpl(url, { ...init, signal: AbortSignal.timeout(X_TIMEOUT_MS), redirect: 'error' })
    let body = null
    try {
      body = await res.json()
    } catch {
      body = null
    }
    return { status: res.status, ok: res.ok, body }
  }

  function mapXError(status) {
    if (status === 429) return 'rate_limited'
    if (status === 401 || status === 402 || status === 403) return 'x_unavailable'
    return 'x_unavailable'
  }

  function upgradeProfileImage(url) {
    if (typeof url !== 'string') return ''
    let u = url.trim()
    if (!avatarAllowed(u)) return ''
    // the API's default "_normal" variant is tiny; the 400x400 variant is the same X-hosted image, sharp in the passport
    u = u.replace(/_normal(\.[a-z0-9]+)(\?.*)?$/i, '_400x400$1$2')
    return u.slice(0, 600)
  }

  async function fetchProfile(accessToken) {
    const url = `${cfg.apiBase}/2/users/me?user.fields=profile_image_url`
    let r
    try {
      r = await fetchJson(url, { method: 'GET', headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json', 'User-Agent': USER_AGENT } })
    } catch {
      return { ok: false, code: 'x_unavailable' }
    }
    if (!r.ok) {
      console.warn('[auth] profile lookup failed status=' + r.status)
      return { ok: false, code: mapXError(r.status) }
    }
    const d = r.body && r.body.data
    if (!d || typeof d.id !== 'string' || !/^\d{1,30}$/.test(d.id) || typeof d.name !== 'string' || typeof d.username !== 'string') {
      return { ok: false, code: 'profile_invalid' }
    }
    const name = d.name.replace(/\s+/g, ' ').trim().slice(0, 80)
    const username = d.username.replace(/^@+/, '').trim().slice(0, 30)
    if (!name || !username) return { ok: false, code: 'profile_invalid' }
    return { ok: true, profile: { id: d.id, name, username, image: upgradeProfileImage(d.profile_image_url) } }
  }

  async function exchangeCode(code, verifier) {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`, 'utf8').toString('base64')
    const form = new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      code_verifier: verifier,
    })
    let r
    try {
      r = await fetchJson(`${cfg.apiBase}/2/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: form.toString(),
      })
    } catch {
      return { ok: false, code: 'token_failed' }
    }
    if (!r.ok || !r.body || typeof r.body.access_token !== 'string') {
      console.warn('[auth] token exchange failed status=' + r.status)
      return { ok: false, code: mapXError(r.status) }
    }
    return { ok: true, accessToken: r.body.access_token }
  }

  async function serveAvatar(req, res, id) {
    if (!/^\d{1,30}$/.test(id)) return json(res, 400, { error: 'bad_request' })
    const row = state.db.prepare('SELECT profile_image_url, profile_image_type FROM users WHERE x_user_id = ?').get(id)
    if (!row) return json(res, 404, { error: 'not_found' })
    const file = path.join(avatarDir, `${id}.bin`)
    const sendImage = async (type) => {
      try {
        const buf = await fsp.readFile(file)
        res.writeHead(200, {
          'Content-Type': type || 'image/jpeg',
          'Content-Length': buf.length,
          'Cache-Control': 'private, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        res.end(req.method === 'HEAD' ? undefined : buf)
        return true
      } catch {
        return false
      }
    }
    if (await sendImage(row.profile_image_type)) return
    // cache miss: download the X-hosted profile image once (CDN fetch, not an X API call)
    if (!row.profile_image_url) return json(res, 404, { error: 'not_found' })
    let pending = state.inflightAvatars.get(id)
    if (!pending) {
      pending = (async () => {
        try {
          const r = await cfg.fetchImpl(row.profile_image_url, { signal: AbortSignal.timeout(X_TIMEOUT_MS), redirect: 'follow', headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' } })
          if (!r.ok) return null
          const finalUrl = r.url || row.profile_image_url
          if (!avatarAllowed(finalUrl)) return null
          const type = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
          if (!/^image\/(jpeg|jpg|png|webp|gif)$/.test(type)) return null
          const ab = await r.arrayBuffer()
          if (!ab || ab.byteLength === 0 || ab.byteLength > MAX_AVATAR_BYTES) return null
          const buf = Buffer.from(ab)
          const tmp = `${file}.${process.pid}.tmp`
          await fsp.writeFile(tmp, buf, { mode: 0o640 })
          await fsp.rename(tmp, file)
          try {
            state.db.prepare('UPDATE users SET profile_image_type = ? WHERE x_user_id = ?').run(type, id)
          } catch {
            /* non-fatal */
          }
          return type
        } catch {
          return null
        } finally {
          state.inflightAvatars.delete(id)
        }
      })()
      state.inflightAvatars.set(id, pending)
    }
    const type = await pending
    if (!type || !(await sendImage(type))) return json(res, 404, { error: 'not_found' })
  }

  async function handle(req, res, url) {
    const pathname = url.pathname
    if (!pathname.startsWith('/api/')) return false
    const startsOAuth = pathname === '/api/auth/x/login' || pathname === '/api/auth/x/callback'
    if (startsOAuth && (!cfg.clientId || !cfg.clientSecret)) {
      json(res, 503, { error: 'not_configured' })
      return true
    }
    if (!db()) {
      json(res, 503, { error: 'unavailable' })
      return true
    }
    try {
      // Community data endpoints (ornaments, wishes, statistics) — never call the X API.
      if (await community.handle(req, res, url)) return true
      // ── GET /api/auth/me — local session lookup only, never calls X ─────────────────────
      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const s = getSession(req)
        json(res, 200, s ? { authenticated: true, user: publicUser(s.user) } : { authenticated: false })
        return true
      }

      // ── GET /api/auth/x/login — begin OAuth 2.0 Authorization Code + PKCE ───────────────
      if (pathname === '/api/auth/x/login' && req.method === 'GET') {
        const update = url.searchParams.get('update') === '1' && !!getSession(req)
        const stateVal = b64url(crypto.randomBytes(32))
        const verifier = b64url(crypto.randomBytes(48))
        const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
        const now = Date.now()
        state.db.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').run(now)
        state.db.prepare('INSERT INTO oauth_states (state_hash, verifier, update_profile, expires_at) VALUES (?, ?, ?, ?)').run(sha256hex(stateVal), verifier, update ? 1 : 0, now + STATE_TTL_MS)
        const authUrl = new URL(`${cfg.authorizeBase}/i/oauth2/authorize`)
        authUrl.search = new URLSearchParams({
          response_type: 'code',
          client_id: cfg.clientId,
          redirect_uri: cfg.redirectUri,
          scope: SCOPES.join(' '),
          state: stateVal,
          code_challenge: challenge,
          code_challenge_method: 'S256',
        })
          .toString()
          .replace(/\+/g, '%20')
        console.log('[auth] login started' + (update ? ' (profile update)' : ''))
        redirect(res, authUrl.toString(), [cookie(STATE_COOKIE, stateVal, { maxAge: STATE_TTL_MS / 1000, path: '/api/auth/x', secure: cfg.secureCookies })])
        return true
      }

      // ── GET /api/auth/x/callback — finish OAuth ────────────────────────────────────────
      if (pathname === '/api/auth/x/callback' && req.method === 'GET') {
        const clearState = clearCookie(STATE_COOKIE, '/api/auth/x')
        const oauthError = url.searchParams.get('error')
        if (oauthError) {
          console.warn('[auth] callback error=' + String(oauthError).slice(0, 40))
          backHome(res, { auth: 'error', code: oauthError === 'access_denied' ? 'access_denied' : 'oauth_error' }, [clearState])
          return true
        }
        const code = url.searchParams.get('code') || ''
        const stateParam = url.searchParams.get('state') || ''
        const cookieState = parseCookies(req)[STATE_COOKIE] || ''
        if (!code || !stateParam || !cookieState || !safeEqual(stateParam, cookieState)) {
          console.warn('[auth] callback rejected: state mismatch')
          backHome(res, { auth: 'error', code: 'state_mismatch' }, [clearState])
          return true
        }
        const stateHash = sha256hex(stateParam)
        const row = state.db.prepare('SELECT verifier, update_profile, expires_at FROM oauth_states WHERE state_hash = ?').get(stateHash)
        // single-use: the state row is removed immediately
        state.db.prepare('DELETE FROM oauth_states WHERE state_hash = ?').run(stateHash)
        if (!row || row.expires_at <= Date.now()) {
          console.warn('[auth] callback rejected: state expired')
          backHome(res, { auth: 'error', code: 'state_expired' }, [clearState])
          return true
        }
        const tokens = await exchangeCode(code, row.verifier)
        if (!tokens.ok) {
          backHome(res, { auth: 'error', code: tokens.code }, [clearState])
          return true
        }
        const profileRes = await fetchProfile(tokens.accessToken)
        // drop the access token reference as soon as the single lookup is done — it is never persisted
        if (!profileRes.ok) {
          backHome(res, { auth: 'error', code: profileRes.code }, [clearState])
          return true
        }
        const p = profileRes.profile
        const now = Date.now()
        const existing = state.db.prepare('SELECT * FROM users WHERE x_user_id = ?').get(p.id)
        let userRow
        if (!existing) {
          const number = allocatePassportNumber()
          try {
            state.db
              .prepare(
                'INSERT INTO users (x_user_id, name, username, profile_image_url, profile_image_type, profile_fetched_at, passport_number, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)',
              )
              .run(p.id, p.name, p.username, p.image, now, number, now, now)
            console.log('[auth] new user registered (profile stored, passport allocated)')
          } catch (err) {
            // unique x_user_id race: fall back to the row created by the other request
            console.warn('[auth] concurrent registration resolved')
          }
          userRow = state.db.prepare('SELECT * FROM users WHERE x_user_id = ?').get(p.id)
        } else if (row.update_profile) {
          state.db
            .prepare(
              "UPDATE users SET name = ?, username = ?, profile_image_url = ?, profile_image_type = CASE WHEN profile_image_url = ? THEN profile_image_type ELSE NULL END, profile_fetched_at = ?, updated_at = ? WHERE x_user_id = ?",
            )
            .run(p.name, p.username, p.image, p.image, now, now, p.id)
          try {
            await fsp.rm(path.join(avatarDir, `${p.id}.bin`), { force: true })
          } catch {
            /* non-fatal */
          }
          console.log('[auth] profile updated on explicit request')
          userRow = state.db.prepare('SELECT * FROM users WHERE x_user_id = ?').get(p.id)
        } else {
          // returning user: keep the stored profile and its retrieval timestamp, no update
          console.log('[auth] returning user signed in (stored profile reused)')
          userRow = existing
        }
        if (!userRow) {
          backHome(res, { auth: 'error', code: 'server_error' }, [clearState])
          return true
        }
        // rotate: if the browser already had a session, revoke it
        const oldToken = parseCookies(req)[SESSION_COOKIE]
        if (oldToken) {
          try {
            state.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256hex(oldToken))
          } catch {
            /* non-fatal */
          }
        }
        const sessionCookie = createSession(userRow.x_user_id)
        backHome(res, { auth: 'ok' }, [clearState, sessionCookie])
        return true
      }

      // ── POST /api/auth/logout ──────────────────────────────────────────────────────────
      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        await drain(req)
        if (!isSameOrigin(req)) return json(res, 403, { error: 'forbidden' }), true
        const s = getSession(req)
        if (s) state.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(s.tokenHash)
        json(res, 200, { ok: true }, { 'Set-Cookie': clearCookie(SESSION_COOKIE, '/') })
        return true
      }

      // ── POST /api/auth/delete — user-requested erasure of all stored data ──────────────
      if (pathname === '/api/auth/delete' && req.method === 'POST') {
        await drain(req)
        if (!isSameOrigin(req)) return json(res, 403, { error: 'forbidden' }), true
        const s = getSession(req)
        if (!s) return json(res, 401, { error: 'unauthorized' }), true
        const id = s.user.x_user_id
        // community ornament (and its slot) is released; a featured record stays as a permanent
        // unclaimed tree slot (user_id becomes NULL via ON DELETE SET NULL); wishes cascade
        state.db.prepare("DELETE FROM ornaments WHERE user_id = ? AND status = 'community'").run(id)
        state.db.prepare('UPDATE ornaments SET associated_at = NULL WHERE user_id = ?').run(id)
        state.db.prepare('DELETE FROM sessions WHERE x_user_id = ?').run(id)
        state.db.prepare('DELETE FROM users WHERE x_user_id = ?').run(id)
        try {
          await fsp.rm(path.join(avatarDir, `${id}.bin`), { force: true })
        } catch {
          /* non-fatal */
        }
        console.log('[auth] user data deleted on request')
        json(res, 200, { ok: true }, { 'Set-Cookie': clearCookie(SESSION_COOKIE, '/') })
        return true
      }

      // ── GET /api/avatar/:id — same-origin cached profile image ─────────────────────────
      const m = /^\/api\/avatar\/([^/]+)$/.exec(pathname)
      if (m && (req.method === 'GET' || req.method === 'HEAD')) {
        await serveAvatar(req, res, decodeURIComponent(m[1]))
        return true
      }

      json(res, 404, { error: 'not_found' })
      return true
    } catch (err) {
      // never echo request data, tokens or secrets
      console.error('[auth] handler error:', (err && (err.code || err.name)) || 'error')
      if (!res.headersSent) json(res, 500, { error: 'server_error' })
      else res.destroy()
      return true
    }
  }

  return { handle, init }
}
