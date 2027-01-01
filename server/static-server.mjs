#!/usr/bin/env node
// Based Christmas 2026 — dependency-free static server for the built SPA (dist/).
//
// Isolated by design: no global modules, no process manager, no systemd unit.
// Configured entirely through environment variables:
//   BC_HOST        interface to bind          (default 0.0.0.0)
//   BC_PORT        port to listen on          (default 3301)
//   BC_ROOT        directory to serve         (default <project>/dist)
//   BC_BODY_LIMIT  unused (read-only server; present for symmetry with future API)
//
// Features: SPA fallback to index.html, strict path traversal protection,
// explicit MIME table, on-the-fly gzip for text assets, immutable caching for
// Vite-hashed bundles, sensible security headers (incl. a strict CSP).

import http from 'node:http'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { createAuth } from './auth.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const HOST = process.env.BC_HOST || '127.0.0.1'
const PORT = Number(process.env.BC_PORT || 3301)
const ROOT = path.resolve(process.env.BC_ROOT || path.join(PROJECT_ROOT, 'dist'))

// X (Twitter) authentication API (OAuth 2.0 + PKCE + SQLite sessions), same origin as the SPA.
// Credentials come from the backend environment file only; nothing is ever sent to the browser.
const AUTH_PUBLIC_ORIGIN = process.env.BC_PUBLIC_ORIGIN || `http://${HOST}:${PORT}`
const auth = createAuth({
  publicOrigin: AUTH_PUBLIC_ORIGIN,
  redirectUri: process.env.X_REDIRECT_URI,
  clientId: process.env.X_OAUTH2_CLIENT_ID,
  clientSecret: process.env.X_OAUTH2_CLIENT_SECRET,
  apiBase: process.env.X_API_BASE,
  authorizeBase: process.env.X_AUTHORIZE_BASE,
  dataDir: process.env.BC_DATA_DIR || path.join(PROJECT_ROOT, 'data'),
  secureCookies: AUTH_PUBLIC_ORIGIN.startsWith('https://'),
  avatarOrigin: process.env.X_AVATAR_ORIGIN || undefined,
})

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json',
}

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest'])
const HASHED = /-[A-Za-z0-9_-]{8}\.(?:js|css|woff2?)$/

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

const gzipCache = new Map() // key -> { mtimeMs, size, buf }

function baseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Content-Security-Policy': CSP,
    ...extra,
  }
}

function cacheControl(urlPath) {
  const ext = path.extname(urlPath).toLowerCase()
  if (/^\/assets\/[^/]+$/.test(urlPath) && HASHED.test(urlPath)) return 'public, max-age=31536000, immutable'
  if (ext === '.html') return 'no-cache'
  if (ext === '.woff2' || ext === '.woff' || ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp' || ext === '.svg' || ext === '.ico')
    return 'public, max-age=86400'
  return 'public, max-age=3600'
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, baseHeaders(headers))
  res.end(body)
}

function sendText(res, status, text, extra = {}) {
  send(res, status, text, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(text), ...extra })
}

/** Resolve a URL pathname to a real file inside ROOT, or null. */
function resolveSafe(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  // reject any explicit parent-directory segment (also when it was percent-encoded)
  if (decoded.split(/[\\/]/).some((seg) => seg === '..')) return null
  const normalized = path.posix.normalize(decoded)
  if (normalized.includes('..')) return null
  const abs = path.join(ROOT, normalized)
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return null
  return abs
}

async function statFile(p) {
  try {
    const st = await fsp.stat(p)
    return st.isFile() ? st : null
  } catch {
    return null
  }
}

function maybeGzip(req, res, buf, ext, headers, etag) {
  const ae = String(req.headers['accept-encoding'] || '')
  if (!COMPRESSIBLE.has(ext) || !/\bgzip\b/.test(ae) || buf.length < 1024) {
    res.writeHead(200, baseHeaders({ ...headers, 'Content-Length': buf.length }))
    return res.end(req.method === 'HEAD' ? undefined : buf)
  }
  const key = etag
  const cached = gzipCache.get(key)
  if (cached && cached.mtimeMs === headers.__mtime && cached.size === buf.length) {
    res.writeHead(200, baseHeaders({ ...stripInternal(headers), 'Content-Encoding': 'gzip', 'Content-Length': cached.buf.length, Vary: 'Accept-Encoding' }))
    return res.end(req.method === 'HEAD' ? undefined : cached.buf)
  }
  return zlib.gzip(buf, { level: 6 }, (err, gz) => {
    if (err) {
      res.writeHead(200, baseHeaders({ ...stripInternal(headers), 'Content-Length': buf.length }))
      return res.end(req.method === 'HEAD' ? undefined : buf)
    }
    if (gzipCache.size > 64) gzipCache.clear()
    gzipCache.set(key, { mtimeMs: headers.__mtime, size: buf.length, buf: gz })
    res.writeHead(200, baseHeaders({ ...stripInternal(headers), 'Content-Encoding': 'gzip', 'Content-Length': gz.length, Vary: 'Accept-Encoding' }))
    res.end(req.method === 'HEAD' ? undefined : gz)
  })
}

function stripInternal(h) {
  const { __mtime, ...rest } = h
  return rest
}

async function serveFile(req, res, abs, urlPath, st) {
  const ext = path.extname(abs).toLowerCase()
  const size = st.size
  const etag = `"${size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl(urlPath),
    ETag: etag,
    'Last-Modified': st.mtime.toUTCString(),
    'Accept-Ranges': 'bytes',
    __mtime: st.mtimeMs,
  }

  // Conditional request
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, baseHeaders(stripInternal(headers)))
    return res.end()
  }

  const range = req.headers.range
  if (range && /^bytes=\d*-\d*$/.test(range)) {
    const [s, e] = range.replace('bytes=', '').split('-')
    let start = s === '' ? Math.max(0, size - Number(e)) : Number(s)
    let end = s === '' || e === '' ? size - 1 : Math.min(size - 1, Number(e))
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
      res.writeHead(416, baseHeaders({ 'Content-Range': `bytes */${size}` }))
      return res.end()
    }
    res.writeHead(206, baseHeaders({ ...stripInternal(headers), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 }))
    if (req.method === 'HEAD') return res.end()
    return fs.createReadStream(abs, { start, end }).pipe(res)
  }

  if (req.method === 'HEAD') {
    const wantsGzip = COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && size >= 1024
    res.writeHead(200, baseHeaders({ ...stripInternal(headers), 'Content-Length': size, ...(wantsGzip ? { Vary: 'Accept-Encoding' } : {}) }))
    return res.end()
  }

  let buf
  try {
    buf = await fsp.readFile(abs)
  } catch (err) {
    console.error('[static] read error', urlPath, err.code || err.message)
    return sendText(res, 500, 'Internal Server Error')
  }
  if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && buf.length >= 1024) {
    return maybeGzip(req, res, buf, ext, headers, `${abs}:${etag}`)
  }
  res.writeHead(200, baseHeaders(stripInternal(headers)))
  res.end(buf)
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url || '/', 'http://localhost')
    // API routes (X authentication, sessions, cached avatars) are handled before the static files.
    if (u.pathname === '/api' || u.pathname.startsWith('/api/')) {
      await auth.handle(req, res, u)
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' })
    }
    let pathname = u.pathname
    if (pathname.length > 512) return sendText(res, 414, 'URI Too Long')

    let abs = resolveSafe(pathname)
    if (!abs) return sendText(res, 400, 'Bad Request')

    let st = await statFile(abs)
    if (st && abs === ROOT) {
      abs = path.join(ROOT, 'index.html')
      st = await statFile(abs)
      pathname = '/index.html'
    }
    if (st) return serveFile(req, res, abs, pathname, st)

    // Directory with an index.html (e.g. /review/ → dist/review/index.html): serve it,
    // redirecting the bare path to the trailing-slash form so relative links resolve.
    if (!path.extname(pathname)) {
      let dst = null
      try {
        dst = await fsp.stat(abs)
      } catch {
        /* not a directory */
      }
      if (dst && dst.isDirectory()) {
        const idx = path.join(abs, 'index.html')
        const ist = await statFile(idx)
        if (ist) {
          if (!pathname.endsWith('/')) {
            res.writeHead(301, baseHeaders({ Location: `${pathname}/${u.search || ''}`, 'Cache-Control': 'no-cache' }))
            return res.end()
          }
          return serveFile(req, res, idx, `${pathname}index.html`, ist)
        }
      }
    }

    // Not a file. Only SPA routes (no extension, not under /assets) fall back to the shell.
    const ext = path.extname(pathname)
    if (!ext && !pathname.startsWith('/assets/')) {
      const idx = path.join(ROOT, 'index.html')
      const ist = await statFile(idx)
      if (ist) return serveFile(req, res, idx, '/index.html', ist)
    }
    return sendText(res, 404, 'Not Found', { 'Cache-Control': 'no-store' })
  } catch (err) {
    console.error('[static] handler error', err)
    if (!res.headersSent) sendText(res, 500, 'Internal Server Error')
    else res.destroy()
  }
})

server.keepAliveTimeout = 30_000
server.headersTimeout = 35_000
server.requestTimeout = 30_000

server.on('error', (err) => {
  console.error(`[static] failed to start on ${HOST}:${PORT}: ${err.code || err.message}`)
  process.exit(1)
})

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error(`[static] ${ROOT}/index.html not found — run "npm run build" first`)
  process.exit(1)
}

server.listen(PORT, HOST, () => {
  console.log(`[static] Based Christmas 2026 serving ${ROOT} on http://${HOST}:${PORT}`)
})

function shutdown(sig) {
  console.log(`[static] ${sig} received, closing`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 2500).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
