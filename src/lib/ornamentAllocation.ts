// Main-tree ornament allocation (Phase 1.2).
//
// Pure functions that turn the geometry-aware slot fields (computed offline by
// scripts/plan-slots.ts and stored in data/slots.generated.ts) into the
// allocations the village uses:
//   • MEMBER_SLOTS  — 32 dedicated featured-member slots on the front/side arc
//                     of the main tree (never shared with guests or decor),
//   • BASE_SLOTS    — official Base-logo hero ornaments, spread over the tree,
//   • community     — every remaining valid slot, in fill order (guests and
//                     future real registrations); slot k never moves,
//   • decor         — the community slots after the capacity (glossy baubles),
//   • previews      — free slots reserved for the visitor's own preview ornaments.

import { COMMUNITY_ORNAMENT_SIZE, slotsClash, type OrnamentSlot } from './layout'

export const MEMBER_ORNAMENT_COUNT = 32
/** 16 additional featured-member slots for the extra community members (p34…p49). */
export const EXTRA_MEMBER_COUNT = 16
export const MEMBER_ORNAMENT_SIZE = COMMUNITY_ORNAMENT_SIZE
export const BASE_ORNAMENT_COUNT = 11
export const BASE_ORNAMENT_SIZE = 0.58
export const PREVIEW_ORNAMENT_SIZE = 0.46
/** Featured members stand on the front/side arc: |azimuth| ≤ 64°. */
export const MEMBER_ARC = 1.12
/** How many members each tier of the main tree carries (tiers 1–7). */
export const MEMBER_TIER_QUOTA: Array<[number, number]> = [[1, 5], [2, 5], [3, 5], [4, 5], [5, 4], [6, 4], [7, 4]]

export function wrapAngle(a: number): number {
  let x = a % (Math.PI * 2)
  if (x > Math.PI) x -= Math.PI * 2
  if (x < -Math.PI) x += Math.PI * 2
  return x
}

export interface MainFieldSet {
  community: OrnamentSlot[]
  base: OrnamentSlot[]
  preview: OrnamentSlot[]
}

export interface MainAllocation {
  members: OrnamentSlot[]
  /** extra member slots (p34…p49) — taken from the unused tail of the community field */
  extraMembers: OrnamentSlot[]
  base: OrnamentSlot[]
  community: OrnamentSlot[]
  decor: OrnamentSlot[]
  previews: OrnamentSlot[]
}

/**
 * 16 additional featured-member slots (the extra community members p34…p49).
 * They are picked from the UNUSED tail of the main-tree community field (after the community
 * capacity and the decor slots), so every slot that is already in use — the 32 featured members,
 * the Base ornaments, the community ornaments and the decor baubles — stays exactly where it is.
 * Front-face slots are preferred; every pick is clash-checked against everything already placed.
 */
export function pickExtraMemberSlots(freeField: OrnamentSlot[], taken: OrnamentSlot[], count = EXTRA_MEMBER_COUNT): OrnamentSlot[] {
  const cands = freeField
    .filter((c) => !taken.some((t) => slotsClash(c, t, 0.08)))
    .sort((a, b) => Math.abs(wrapAngle(a.angle)) - Math.abs(wrapAngle(b.angle)))
  const chosen: OrnamentSlot[] = []
  for (const c of cands) {
    if (chosen.length >= count) break
    if (chosen.some((k) => slotsClash(c, k, 0.08))) continue
    chosen.push(c)
  }
  return chosen.map((s, i) => ({ ...s, id: 600000 + i, size: MEMBER_ORNAMENT_SIZE }))
}

function nearestTo(cands: Array<{ slot: OrnamentSlot; a: number }>, target: number, used: Set<OrnamentSlot>): OrnamentSlot | null {
  let best: OrnamentSlot | null = null
  let bd = Infinity
  for (const c of cands) {
    if (used.has(c.slot)) continue
    const d = Math.abs(c.a - target)
    if (d < bd) { bd = d; best = c.slot }
  }
  return best
}

/** 32 dedicated featured-member slots on the front/side arc, spread evenly per tier. */
export function pickMemberSlots(field: OrnamentSlot[], arc = MEMBER_ARC): OrnamentSlot[] {
  const out: OrnamentSlot[] = []
  const used = new Set<OrnamentSlot>()
  for (const [tier, n] of MEMBER_TIER_QUOTA) {
    const cands = field
      .filter((s) => s.tier === tier)
      .map((slot) => ({ slot, a: wrapAngle(slot.angle) }))
      .filter((c) => Math.abs(c.a) <= arc + 0.02)
      .sort((p, q) => p.a - q.a)
    for (let k = 0; k < n; k++) {
      const target = -arc + ((k + 0.5) / n) * 2 * arc
      const pick = nearestTo(cands, target, used)
      if (!pick) continue
      used.add(pick)
      out.push({ ...pick, id: out.length, size: MEMBER_ORNAMENT_SIZE })
    }
  }
  return out
}

function dist3(a: OrnamentSlot, b: OrnamentSlot): number {
  const dx = Math.sin(a.angle) * a.radius - Math.sin(b.angle) * b.radius
  const dz = Math.cos(a.angle) * a.radius - Math.cos(b.angle) * b.radius
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

/** Official Base ornaments: hero slots spread over the front/side face, clear of every member ornament. */
export function pickBaseSlots(baseField: OrnamentSlot[], memberSlots: OrnamentSlot[], count = BASE_ORNAMENT_COUNT): OrnamentSlot[] {
  const free = baseField.filter((b) => !memberSlots.some((m) => slotsClash(b, m, 0.12)) && Math.abs(wrapAngle(b.angle)) <= 1.8)
  if (free.length === 0) return []
  const chosen: OrnamentSlot[] = []
  // seed: the slot closest to the middle of the front face (tier 4–5, centre)
  let seed = free[0], sd = Infinity
  for (const c of free) {
    const d = dist3(c, { ...c, angle: 0.1, radius: 3.6, y: 8.4 })
    if (d < sd) { sd = d; seed = c }
  }
  chosen.push(seed)
  while (chosen.length < Math.min(count, free.length)) {
    let best: OrnamentSlot | null = null, bs = -Infinity
    for (const c of free) {
      if (chosen.includes(c)) continue
      let dmin = Infinity
      for (const m of memberSlots) dmin = Math.min(dmin, dist3(c, m) * 0.85)
      for (const k of chosen) dmin = Math.min(dmin, dist3(c, k))
      // prefer the front face a little so the Base logo ornaments stay discoverable
      const pen = 1 - 0.3 * Math.max(0, Math.abs(wrapAngle(c.angle)) - 1.0)
      const score = dmin * pen
      if (score > bs) { bs = score; best = c }
    }
    if (!best) break
    chosen.push(best)
  }
  return chosen.map((s, i) => ({ ...s, id: 900000 + i, size: BASE_ORNAMENT_SIZE }))
}

export function allocateMainTree(fields: MainFieldSet, capacity: number, decorCount: number, previewCount = 24): MainAllocation {
  const members = pickMemberSlots(fields.community)
  const base = pickBaseSlots(fields.base, members)
  const taken = [...members, ...base]
  const community = fields.community
    .filter((c) => !members.some((m) => slotsClash(c, m, 0.08)) && !base.some((b) => slotsClash(c, b, 0.14)))
    .map((c, i) => ({ ...c, id: i }))
  const usedCommunity = community.slice(0, capacity)
  const decor = community.slice(capacity, capacity + decorCount).map((c, i) => ({ ...c, id: 800000 + i }))
  const extraMembers = pickExtraMemberSlots(community.slice(capacity + decorCount), [...taken, ...usedCommunity, ...decor])
  const all = [...taken, ...usedCommunity, ...decor, ...extraMembers]
  const previews = fields.preview
    .filter((p) => !all.some((t) => slotsClash(p, t, 0.06)))
    .slice(0, previewCount)
    .map((p, i) => ({ ...p, id: 700000 + i, size: PREVIEW_ORNAMENT_SIZE }))
  return { members, extraMembers, base, community: usedCommunity, decor, previews }
}
