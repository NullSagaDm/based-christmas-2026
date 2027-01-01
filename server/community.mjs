// Based Christmas 2026 — persistent community data (ornaments, featured-member
// association, wishes and public tree statistics), stored in the same SQLite
// database as the X authentication (data/auth.sqlite3).
//
// Source of truth: the database. The slot registry (community-data.mjs, generated
// from the client's geometry-aware slot plan) defines which slots exist; the
// ornaments table records what is actually hanging on which tree.
//
//   GET  /api/community       -> every ornament + live per-tree statistics (no X API call)
//   GET  /api/wishes          -> persisted community wishes, newest first (no X API call)
//   POST /api/wishes          -> seal a wish (session required; author = stored X profile)
//   POST /api/ornament/hang   -> associate / allocate the signed-in account's ornament:
//                                  • already hung            -> existing ornament, no new slot,
//                                  • curated featured member -> link the existing featured record,
//                                  • anyone else             -> atomic allocation of the next free slot.
//
// X API cost: ZERO. Profiles come from the users table (written once at sign-in) and
// pictures from the same-origin avatar cache. No route here ever contacts X.

import crypto from 'node:crypto'
import { FEATURED_MEMBERS, TREES_DEF } from './community-data.mjs'

export const WISH_MAX_LENGTH = 200
export const WISH_MIN_LENGTH = 4
const MAX_BODY_BYTES = 4096

/** The two outcomes, with the exact user-facing messages. */
export const MESSAGES = {
  new: "You're now part of Based Christmas 2026!",
  already: "You're already part of our Christmas tree! Merry Christmas!",
}

const FEATURED_BY_SLOT = new Map(FEATURED_MEMBERS.map((m) => [m.memberSlot, m]))
const FEATURED_BY_USERNAME = new Map(FEATURED_MEMBERS.filter((member) => member.username).map((member) => [member.username.toLowerCase(), member]))

// Slot geometry lookup + allocation order: every validated community slot of the three
// existing trees first (main -> Tree II -> Tree III), then the decorative-bauble slots
// as overflow. No additional tree is ever created.
const SLOTS = new Map()
for (const t of TREES_DEF) {
  for (const s of [...t.communitySlots, ...t.decorSlots]) SLOTS.set(`${t.id}:${s.slotId}`, s)
}
const ALLOC_ORDER = []
for (const pass of ['communitySlots', 'decorSlots']) {
  for (const t of TREES_DEF) {
    for (const s of t[pass]) ALLOC_ORDER.push({ treeId: t.id, slotId: s.slotId, geom: s, kind: pass === 'communitySlots' ? 'c' : 'd' })
  }
}

const TREE_CAPACITY = TREES_DEF.map((t) => ({
  id: t.id,
  name: t.name,
  shortName: t.shortName,
  featuredSlots: t.featuredCount,
  communitySlots: t.communitySlots.length,
  decorSlots: t.decorSlots.length,
  capacity: t.featuredCount + t.communitySlots.length,
}))

export function createCommunity(core) {
  const { getDb, getSession, isSameOrigin, drain, json } = core
  let ready = false

  function db() {
    const d = getDb()
    if (d && !ready) init(d)
    return d
  }

  function init(d) {
    if (ready) return
    d.exec(`
      CREATE TABLE IF NOT EXISTS ornaments (
        ornament_id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE REFERENCES users(x_user_id) ON DELETE SET NULL,
        tree_id TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        z REAL NOT NULL,
        rot_y REAL NOT NULL,
        size REAL NOT NULL,
        attach_dy REAL NOT NULL,
        attach_dr REAL NOT NULL,
        layer INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL CHECK (status IN ('featured', 'community')),
        member_slot INTEGER,
        created_at INTEGER NOT NULL,
        associated_at INTEGER,
        UNIQUE (tree_id, slot_id)
      );
      CREATE INDEX IF NOT EXISTS ornaments_user ON ornaments(user_id);
      CREATE INDEX IF NOT EXISTS ornaments_tree ON ornaments(tree_id);
      CREATE TABLE IF NOT EXISTS wishes (
        wish_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(x_user_id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS wishes_created ON wishes(created_at);
      CREATE INDEX IF NOT EXISTS wishes_user ON wishes(user_id);
    `)
    // Idempotent seed of the 48 curated featured members: their fixed slots on The Base
    // Tree are permanent. Re-running never moves, duplicates or overwrites an association.
    const now = Date.now()
    const seed = d.prepare(
      `INSERT OR IGNORE INTO ornaments
        (ornament_id, user_id, tree_id, slot_id, x, y, z, rot_y, size, attach_dy, attach_dr, layer, status, member_slot, created_at, associated_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'featured', ?, ?, NULL)`,
    )
    let inserted = 0
    d.exec('BEGIN IMMEDIATE')
    try {
      for (const m of FEATURED_MEMBERS) {
        const r = seed.run(m.ornamentId, m.treeId, m.slotId, m.x, m.y, m.z, m.rotY, m.size, m.attachDy, m.attachDr, m.layer, m.memberSlot, now)
        inserted += Number(r.changes || 0)
      }
      d.exec('COMMIT')
    } catch (err) {
      try {
        d.exec('ROLLBACK')
      } catch {
        /* ignore */
      }
      throw err
    }
    ready = true
    console.log(`[community] database ready — ${FEATURED_MEMBERS.length} featured slots, ${ALLOC_ORDER.length} community/decor slots (seeded ${inserted} new featured records)`)
  }

  // ── row → public shapes ──────────────────────────────────────────────────────────
  const ORNAMENT_SELECT = `
    SELECT o.*, u.name AS u_name, u.username AS u_username, u.profile_fetched_at AS u_fetched_at
    FROM ornaments o LEFT JOIN users u ON u.x_user_id = o.user_id`

  function avatarUrl(userId, fetchedAt) {
    return `/api/avatar/${encodeURIComponent(userId)}?v=${Number(fetchedAt || 0)}`
  }

  function publicOrnament(row) {
    const featured = row.status === 'featured' ? FEATURED_BY_SLOT.get(Number(row.member_slot)) : null
    const linked = !!row.user_id && !!row.u_username
    let name
    let username
    let avatar
    if (featured) {
      name = linked ? row.u_name : featured.name
      username = linked ? row.u_username : featured.username
      // featured artwork stays the original curated profile photo; once linked the
      // same-origin cached X avatar is the same account's picture
      avatar = linked ? avatarUrl(row.user_id, row.u_fetched_at) : featured.avatar
    } else {
      name = row.u_name || 'Community member'
      username = row.u_username || ''
      avatar = avatarUrl(row.user_id, row.u_fetched_at)
    }
    return {
      id: row.ornament_id,
      ornamentKey: row.ornament_id,
      status: row.status,
      userId: row.user_id || null,
      claimed: row.status === 'featured' ? linked : true,
      treeId: row.tree_id,
      slotId: row.slot_id,
      memberSlot: row.member_slot === null ? null : Number(row.member_slot),
      name,
      username,
      handle: username ? `@${username}` : '',
      avatarUrl: avatar,
      ribbon: featured ? featured.ribbon : '#3f7bff',
      bow: featured ? featured.bow : '#bfe0ff',
      x: Number(row.x),
      y: Number(row.y),
      z: Number(row.z),
      rotY: Number(row.rot_y),
      size: Number(row.size),
      attachDy: Number(row.attach_dy),
      attachDr: Number(row.attach_dr),
      layer: Number(row.layer || 0),
      createdAt: Number(row.created_at),
      associatedAt: row.associated_at ? Number(row.associated_at) : null,
    }
  }

  function publicWish(row) {
    const created = Number(row.created_at)
    return {
      id: row.wish_id,
      text: row.text,
      authorName: row.u_name,
      authorHandle: row.u_username ? `@${row.u_username}` : '',
      authorId: row.user_id,
      avatarUrl: avatarUrl(row.user_id, row.u_fetched_at),
      date: new Date(created).toISOString().slice(0, 10),
      createdAt: created,
    }
  }

  function allOrnaments() {
    return db().prepare(`${ORNAMENT_SELECT} ORDER BY o.created_at ASC, o.ornament_id ASC`).all().map(publicOrnament)
  }

  function ornamentById(d, id) {
    const row = d.prepare(`${ORNAMENT_SELECT} WHERE o.ornament_id = ?`).get(id)
    return row ? publicOrnament(row) : null
  }

  /** Live statistics computed from the database + the slot registry (never hard-coded). */
  function stats() {
    const d = db()
    const ornaments = allOrnaments()
    const trees = TREE_CAPACITY.map((t) => {
      const onTree = ornaments.filter((o) => o.treeId === t.id)
      const featured = onTree.filter((o) => o.status === 'featured').length
      const community = onTree.filter((o) => o.status === 'community')
      const communityInCapacity = community.filter((o) => o.slotId.startsWith('c:')).length
      const decorOccupied = community.filter((o) => o.slotId.startsWith('d:')).length
      const available = Math.max(0, t.communitySlots - communityInCapacity)
      const members = featured + community.length
      return {
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        capacity: t.capacity,
        featuredSlots: t.featuredSlots,
        communitySlots: t.communitySlots,
        decorSlots: t.decorSlots,
        members,
        featured,
        community: community.length,
        communityInCapacity,
        decorOccupied,
        available,
        used: Math.min(members, t.capacity),
      }
    })
    const totalCapacity = trees.reduce((n, t) => n + t.capacity, 0)
    const totalMembers = trees.reduce((n, t) => n + t.members, 0)
    const totalAvailable = trees.reduce((n, t) => n + t.available, 0)
    const totalSlots = TREES_DEF.reduce((n, t) => n + t.featuredCount + t.communitySlots.length + t.decorSlots.length, 0)
    return {
      trees,
      totalCapacity,
      totalMembers,
      totalAvailable,
      totalSlots,
      featuredMembers: ornaments.filter((o) => o.status === 'featured').length,
      featuredClaimed: ornaments.filter((o) => o.status === 'featured' && o.claimed).length,
      communityMembers: ornaments.filter((o) => o.status === 'community').length,
      occupiesDecorPlaceholder: ornaments.filter((o) => o.status === 'community' && o.slotId.startsWith('d:')).length,
      computedAt: Date.now(),
    }
  }

  /** Allocate the first free slot (deterministic order). Caller holds BEGIN IMMEDIATE. */
  function allocateSlot(d, userId, now) {
    const used = new Set(d.prepare('SELECT tree_id, slot_id FROM ornaments').all().map((r) => `${r.tree_id}:${r.slot_id}`))
    const pick = ALLOC_ORDER.find((c) => !used.has(`${c.treeId}:${c.slotId}`))
    if (!pick) return null
    const g = pick.geom
    const id = `x-${userId}`
    d.prepare(
      `INSERT INTO ornaments
        (ornament_id, user_id, tree_id, slot_id, x, y, z, rot_y, size, attach_dy, attach_dr, layer, status, member_slot, created_at, associated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community', NULL, ?, ?)`,
    ).run(id, userId, pick.treeId, pick.slotId, g.x, g.y, g.z, g.rotY, g.size, g.attachDy, g.attachDr, g.layer, now, now)
    return id
  }

  /**
   * Associate or allocate an ornament for a signed-in X account. Atomic: runs inside
   * BEGIN IMMEDIATE, and the (tree_id, slot_id) + user_id UNIQUE constraints guarantee
   * that two concurrent requests can never share a slot or create two ornaments for one account.
   * Returns { outcome: 'featured' | 'existing' | 'new', ornament } or { outcome: 'full' }.
   */
  function hangOrAllocate(sessionUser) {
    const d = db()
    const userId = sessionUser.x_user_id
    const username = String(sessionUser.username || '').replace(/^@+/, '')
    const usernameKey = username.toLowerCase()
    const now = Date.now()
    for (let attempt = 0; attempt < 4; attempt++) {
      d.exec('BEGIN IMMEDIATE')
      try {
        // 1. one ornament per X account — a returning member never gets a second slot
        const mine = d.prepare(`${ORNAMENT_SELECT} WHERE o.user_id = ?`).get(userId)
        if (mine) {
          const o = publicOrnament(mine)
          d.exec('COMMIT')
          return { outcome: o.status === 'featured' ? 'featured' : 'existing', ornament: o }
        }
        // 2. curated featured member: link the existing featured record (matched by the
        //    verified X user ID first — none yet for this account — then by the curated
        //    username mapping). No new ornament, no new slot: the existing one is associated.
        const f = usernameKey ? FEATURED_BY_USERNAME.get(usernameKey) : null
        if (f) {
          const r = d
            .prepare("UPDATE ornaments SET user_id = ?, associated_at = ? WHERE ornament_id = ? AND status = 'featured' AND user_id IS NULL")
            .run(userId, now, f.ornamentId)
          if (Number(r.changes || 0) === 1) {
            const o = ornamentById(d, f.ornamentId)
            d.exec('COMMIT')
            return { outcome: 'featured', ornament: o }
          }
        }
        // 3. new community member: allocate the next free validated slot across the
        //    three existing trees (decorative placeholders are used only after those).
        const id = allocateSlot(d, userId, now)
        if (!id) {
          d.exec('ROLLBACK')
          return { outcome: 'full' }
        }
        const o = ornamentById(d, id)
        d.exec('COMMIT')
        return { outcome: 'new', ornament: o }
      } catch (err) {
        try {
          d.exec('ROLLBACK')
        } catch {
          /* ignore */
        }
        const msg = String((err && err.message) || '')
        if (/SQLITE_BUSY|database is locked/i.test(msg) && attempt < 3) {
          // another writer holds the database — retry the whole transaction
          const wait = 15 * (attempt + 1)
          const until = Date.now() + wait
          while (Date.now() < until) {
            /* short spin; busy_timeout usually handles this */
          }
          continue
        }
        throw err
      }
    }
    throw new Error('allocation_retry_exhausted')
  }

  function readBody(req, limit = MAX_BODY_BYTES) {
    return new Promise((resolve, reject) => {
      let size = 0
      const chunks = []
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > limit) {
          reject(Object.assign(new Error('too_large'), { code: 'too_large' }))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', () => reject(new Error('read_error')))
    })
  }

  function cleanWishText(raw) {
    if (typeof raw !== 'string') return ''
    // strip control characters except newlines/tabs, normalise line endings and spacing
    return raw
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  async function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/')) return false
    if (!db()) {
      json(res, 503, { error: 'unavailable' })
      return true
    }

    // ── GET /api/community — public ornaments + live statistics (no X API call) ─────
    if (url.pathname === '/api/community' && req.method === 'GET') {
      json(res, 200, { ornaments: allOrnaments(), stats: stats(), trees: TREE_CAPACITY })
      return true
    }

    // ── GET /api/wishes — persisted community wishes (no X API call) ────────────────
    if (url.pathname === '/api/wishes' && req.method === 'GET') {
      const rows = db()
        .prepare(
          `SELECT w.wish_id, w.user_id, w.text, w.created_at, u.name AS u_name, u.username AS u_username, u.profile_fetched_at AS u_fetched_at
           FROM wishes w JOIN users u ON u.x_user_id = w.user_id
           ORDER BY w.created_at DESC, w.wish_id DESC LIMIT 500`,
        )
        .all()
      json(res, 200, { wishes: rows.map(publicWish), count: rows.length })
      return true
    }

    // ── POST /api/wishes — seal a wish as the signed-in X account ───────────────────
    if (url.pathname === '/api/wishes' && req.method === 'POST') {
      if (!isSameOrigin(req)) return json(res, 403, { error: 'forbidden' }), true
      const s = getSession(req)
      if (!s) {
        await drain(req)
        return json(res, 401, { error: 'unauthorized' }), true
      }
      let raw
      try {
        raw = await readBody(req)
      } catch {
        return json(res, 400, { error: 'bad_request' }), true
      }
      let parsed = null
      try {
        parsed = JSON.parse(raw)
      } catch {
        parsed = null
      }
      const text = cleanWishText(parsed && parsed.text)
      if (text.length < WISH_MIN_LENGTH || text.length > WISH_MAX_LENGTH) {
        return json(res, 400, { error: 'invalid_text', maxLength: WISH_MAX_LENGTH }), true
      }
      const id = `w-${crypto.randomUUID()}`
      const now = Date.now()
      db().prepare('INSERT INTO wishes (wish_id, user_id, text, created_at) VALUES (?, ?, ?, ?)').run(id, s.user.x_user_id, text, now)
      const row = db()
        .prepare(
          `SELECT w.wish_id, w.user_id, w.text, w.created_at, u.name AS u_name, u.username AS u_username, u.profile_fetched_at AS u_fetched_at
           FROM wishes w JOIN users u ON u.x_user_id = w.user_id WHERE w.wish_id = ?`,
        )
        .get(id)
      json(res, 201, { ok: true, wish: publicWish(row) })
      return true
    }

    // ── POST /api/ornament/hang — associate or allocate the account's ornament ──────
    // The browser sends NO identity fields: everything comes from the validated session
    // cookie and the stored profile. No X API call is ever made here.
    if (url.pathname === '/api/ornament/hang' && req.method === 'POST') {
      await drain(req)
      if (!isSameOrigin(req)) return json(res, 403, { error: 'forbidden' }), true
      const s = getSession(req)
      if (!s) return json(res, 401, { error: 'unauthorized' }), true
      const result = hangOrAllocate(s.user)
      if (result.outcome === 'full') {
        json(res, 409, { error: 'tree_full' })
        return true
      }
      json(res, 200, {
        ok: true,
        outcome: result.outcome,
        already: result.outcome !== 'new',
        message: result.outcome === 'new' ? MESSAGES.new : MESSAGES.already,
        ornament: result.ornament,
        stats: stats(),
      })
      return true
    }

    return false
  }

  return { init: () => db(), handle, stats, allOrnaments }
}
