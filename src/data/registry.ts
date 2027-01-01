// Featured-member ornament registry for the Based Christmas 2026 village.
//
// The 48 curated community members (32 original members p01…p31, p33 + 16 additional
// members p34…p49) keep their original profile photos and their fixed, dedicated slots
// on The Base Tree (ALL_MEMBER_SLOTS). They are the only static ornaments: every other
// ornament comes from the persistent community database (/api/community) — real
// community members who hung their X profile picture — and every unoccupied slot is
// dressed with a decorative bauble placeholder (never a fictional guest identity).
//
// The village always consists of the three configured trees. The database-backed
// allocation fills validated community slots across them; it never creates extra trees.

import { PEOPLE } from './people'
import { EXTRA_MEMBERS } from './cast'
import { TREES, CAPACITY_PER_TREE, type TreeConfig } from './trees'
import type { OrnamentSlot } from '../lib/layout'
import { MAIN_COMMUNITY_SLOTS, MAIN_DECOR_SLOTS, ALL_MEMBER_SLOTS } from '../lib/ornamentPlan'
import { COMMUNITY_DECOR_LIMIT } from './planConstants'
import { SLOTS_GENERATED } from './slots.generated'

export interface RegistryOrnament {
  id: string
  kind: 'member'
  /** Atlas tile index (see lib/avatarAtlas): 0..47 = the 48 featured members. */
  tile: number
  /** Original profile picture URL (featured members only). */
  avatar: string
  name: string
  handle: string
  ribbon: string
  bow: string
  treeIndex: number
  treeId: string
  treeName: string
  slotIndex: number
  /** Index into the dedicated featured-member slots. */
  memberIndex: number
}

const RIBBONS = ['#e23b3b', '#f2c14e', '#2f9bf0', '#35b36a', '#b46cf0', '#f28ab2', '#f08a2e', '#e8e2d4']
const BOWS = ['#ffd166', '#f4f8ff', '#e04444', '#8fe3c8', '#ffb3d1', '#ffd166']

/** Decorative bauble placeholders shown on each community tree (slots after its capacity). */
export const COMMUNITY_TREE_DECOR_COUNT = COMMUNITY_DECOR_LIMIT

/** Per-seed community tree tables from the generated geometry-aware slot fields. */
const treeTables = new Map<string, { community: OrnamentSlot[]; decor: OrnamentSlot[] }>()
export function treeSlotTables(seed: string): { community: OrnamentSlot[]; decor: OrnamentSlot[] } {
  let t = treeTables.get(seed)
  if (!t) {
    const field = SLOTS_GENERATED.communityTrees[seed] ?? SLOTS_GENERATED.communityTrees['community-tree-2'] ?? []
    const community = field.slice(0, 120).map((s, i) => ({ ...s, id: i }))
    const decor = field.slice(120, 120 + COMMUNITY_TREE_DECOR_COUNT).map((s, i) => ({ ...s, id: 800000 + i }))
    t = { community, decor }
    treeTables.set(seed, t)
  }
  return t
}

/** Decor bauble slots for a tree (main tree or community tree). */
export function decorSlotsForTree(config: TreeConfig): OrnamentSlot[] {
  if (config.main) return MAIN_DECOR_SLOTS
  return treeSlotTables(config.seed).decor
}

/** Validated community-member slots of a tree (main tree or community tree). */
export function communitySlotsForTree(config: TreeConfig): OrnamentSlot[] {
  if (config.main) return MAIN_COMMUNITY_SLOTS
  return treeSlotTables(config.seed).community
}

/** Validated slot counts of one tree (derived from the geometry-aware slot plan). */
export function treeSlotInfo(config: TreeConfig): { capacity: number; featuredSlots: number; communitySlots: number; decorSlots: number } {
  if (config.main) {
    return {
      capacity: ALL_MEMBER_SLOTS.length + MAIN_COMMUNITY_SLOTS.length,
      featuredSlots: ALL_MEMBER_SLOTS.length,
      communitySlots: MAIN_COMMUNITY_SLOTS.length,
      decorSlots: MAIN_DECOR_SLOTS.length,
    }
  }
  const t = treeSlotTables(config.seed)
  return { capacity: t.community.length, featuredSlots: 0, communitySlots: t.community.length, decorSlots: t.decor.length }
}

function buildFeatured(): RegistryOrnament[] {
  const main = TREES[0]
  const people = PEOPLE.map((p, i) => ({ p, i }))
  const extra = EXTRA_MEMBERS.map((p, j) => ({ p, i: PEOPLE.length + j }))
  return [...people, ...extra].map(({ p, i }) => ({
    id: `member-${p.id}`,
    kind: 'member' as const,
    memberIndex: i,
    tile: i,
    avatar: p.avatar,
    name: p.name,
    handle: p.handle,
    ribbon: RIBBONS[(i * 3) % RIBBONS.length],
    bow: BOWS[i % BOWS.length],
    treeIndex: 0,
    treeId: main.id,
    treeName: main.name,
    slotIndex: i,
  }))
}

/** The 48 featured community members on The Base Tree (fixed artwork and slots). */
export const REGISTRY: RegistryOrnament[] = buildFeatured()
export const FEATURED_MEMBER_COUNT = REGISTRY.length
export const EXTRA_MEMBER_ORNAMENTS = EXTRA_MEMBERS.length

/** The village always renders its three configured trees (no automatic extra trees). */
export const VILLAGE_TREE_COUNT = TREES.length
export const ACTIVE_TREES: TreeConfig[] = TREES

export interface TreeGroup {
  index: number
  config: TreeConfig
  ornaments: RegistryOrnament[]
}

export const TREE_GROUPS: TreeGroup[] = ACTIVE_TREES.map((config, index) => ({
  index,
  config,
  ornaments: REGISTRY.filter((o) => o.treeIndex === index),
}))

/** Resolve a profile picture for DOM panels. */
export function registryAvatar(o: RegistryOrnament): string {
  return o.avatar
}

export { CAPACITY_PER_TREE }

/** Resolve the world slot (tree-local) for a featured-member ornament. */
export function slotForOrnament(o: RegistryOrnament): OrnamentSlot {
  return ALL_MEMBER_SLOTS[o.memberIndex ?? 0]
}

/** Decor slots for the configured community trees (views onto the same per-tree tables). */
export const COMMUNITY_TREE_DECOR_SLOTS: OrnamentSlot[] = treeSlotTables(TREES[1].seed).decor
