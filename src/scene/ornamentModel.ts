// World-space model of every selectable ornament: the 48 featured community
// members on The Base Tree (static, fixed slots), the 11 official Base ornaments,
// and the real community-member ornaments persisted in the database (allocated
// across the three village trees). Shared by the renderer, the picker
// (ray-sphere selection) and the finder / gallery.

import * as THREE from 'three'
import { REGISTRY, TREE_GROUPS, slotForOrnament, type RegistryOrnament } from '../data/registry'
import { TREES } from '../data/trees'
import { BASE_SLOTS } from '../lib/ornamentPlan'
import type { OrnamentSlot } from '../lib/layout'
import type { CommunityOrnament } from '../lib/community'

export interface CommunityItem {
  o: RegistryOrnament
  position: THREE.Vector3
  radius: number
  angle: number
  slot: OrnamentSlot
  treeScale: number
}

function communityWorld(o: RegistryOrnament): CommunityItem {
  const tree = TREE_GROUPS[o.treeIndex]?.config ?? TREE_GROUPS[0].config
  const slot = slotForOrnament(o)
  const s = tree.scale
  const angle = slot.angle
  return {
    o,
    position: new THREE.Vector3(tree.position[0] + Math.sin(angle) * slot.radius * s, tree.position[1] + slot.y * s, tree.position[2] + Math.cos(angle) * slot.radius * s),
    radius: slot.size * s,
    angle,
    slot,
    treeScale: s,
  }
}

/** The 48 featured members (original photos, fixed dedicated slots on The Base Tree). */
export const COMMUNITY_ITEMS: CommunityItem[] = REGISTRY.map(communityWorld)
export const COMMUNITY_BY_ID = new Map<string, CommunityItem>(COMMUNITY_ITEMS.map((c) => [c.o.id, c]))

export interface BaseItem {
  index: number
  id: string
  slot: OrnamentSlot
  position: THREE.Vector3
  radius: number
  angle: number
}

export const BASE_ITEMS: BaseItem[] = BASE_SLOTS.map((slot, i) => {
  const angle = slot.angle
  return {
    index: i,
    id: `base-${i}`,
    slot,
    position: new THREE.Vector3(Math.sin(angle) * slot.radius, slot.y, Math.cos(angle) * slot.radius),
    radius: slot.size,
    angle,
  }
})

/** World-space placement of one database-backed community ornament. */
export interface UserOrnamentItem {
  o: CommunityOrnament
  position: THREE.Vector3
  radius: number
  angle: number
  /** hook/string attachment offset relative to the ornament centre (world units) */
  attachDy: number
  attachDr: number
}

const _vec = new THREE.Vector3()

/**
 * World-space items for the persisted community ornaments (status 'community').
 * Coordinates, rotation and size were fixed by the server's atomic allocation from
 * the geometry-aware slot registry, so an ornament never moves once allocated.
 */
export function userOrnamentItems(list: CommunityOrnament[]): UserOrnamentItem[] {
  const out: UserOrnamentItem[] = []
  for (const o of list) {
    if (o.status !== 'community') continue
    const angle = Math.atan2(Math.sin(o.rotY), Math.cos(o.rotY))
    out.push({
      o,
      position: _vec.set(o.x, o.y, o.z).clone(),
      radius: o.size,
      angle,
      attachDy: o.attachDy,
      attachDr: o.attachDr,
    })
  }
  return out
}

/** World position of a database-backed ornament's tree (for openers / stats). */
export function treePositionOf(treeId: string): readonly [number, number, number] {
  return (TREES.find((t) => t.id === treeId) ?? TREES[0]).position
}

/** Look up the world anchor of any selectable ornament (for highlight rings & focus). */
export function ornamentAnchor(kind: 'ornament' | 'base', id: string, users: UserOrnamentItem[]): { position: THREE.Vector3; radius: number } | null {
  if (kind === 'ornament') {
    const c = COMMUNITY_BY_ID.get(id)
    if (c) return { position: c.position, radius: c.radius }
    const u = users.find((x) => x.o.id === id)
    return u ? { position: u.position, radius: u.radius } : null
  }
  const b = BASE_ITEMS.find((x) => x.id === id)
  return b ? { position: b.position, radius: b.radius } : null
}

/** Azimuth of any selectable ornament around its own tree (for the close-up camera). */
export function ornamentRadialAz(kind: 'ornament' | 'base', id: string, users: UserOrnamentItem[]): number | undefined {
  if (kind === 'ornament') {
    const c = COMMUNITY_BY_ID.get(id)
    if (c) return c.angle
    return users.find((x) => x.o.id === id)?.angle
  }
  return BASE_ITEMS.find((x) => x.id === id)?.angle
}

/** Profile picture URL for a featured ornament (original photo file). */
export function communityAvatar(o: RegistryOrnament): string {
  return o.avatar
}

/**
 * Display identity of a featured member: once the curated record is linked to a
 * verified X account in the database, the stored X name / username / cached avatar
 * are shown; otherwise the curated roster name/handle and original photo are used.
 */
export function featuredDisplay(o: RegistryOrnament, list: CommunityOrnament[]): { name: string; handle: string; avatar: string; claimed: boolean; userId: string | null } {
  const f = list.find((x) => x.status === 'featured' && x.memberSlot === o.memberIndex)
  if (f && f.claimed && f.userId) return { name: f.name, handle: f.handle, avatar: f.avatarUrl, claimed: true, userId: f.userId }
  return { name: o.name, handle: o.handle, avatar: o.avatar, claimed: false, userId: null }
}
