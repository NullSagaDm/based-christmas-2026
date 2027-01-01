// Deterministic ornament plan shared by the 3D tree, the picker, the finder and
// the Ornament Studio (Phase 1.2).
//
// The raw material is the geometry-aware slot fields computed offline by
// scripts/plan-slots.ts (data/slots.generated.ts): every candidate slot there is
// already validated against the real bough pads, ribbons, garland and lights of
// its tree. This module turns those fields into the main-tree allocation:
//   • MEMBER_SLOTS         32 dedicated featured-member slots (front/side arc),
//   • BASE_SLOTS           official Base-logo hero ornaments,
//   • MAIN_COMMUNITY_SLOTS community ornaments that fit beside them (guests and
//                          future real registrations), slot k fixed forever,
//   • MAIN_DECOR_SLOTS     decorative bauble placeholders (available slots once the
//                          community slots of a tree are full; never create a new tree).
//
// The same registry defines the community slots of Community Tree II and III
// (treeSlotTables in data/registry.ts) — the database-backed ornament API uses the
// generated server/community-data.mjs copy of this plan.

import { SLOTS_GENERATED } from '../data/slots.generated'
import { CAPACITY_PER_TREE, TREES } from '../data/trees'
import { COMMUNITY_DECOR_LIMIT, MAIN_DECOR_LIMIT } from '../data/planConstants'
import {
  allocateMainTree,
  BASE_ORNAMENT_COUNT,
  BASE_ORNAMENT_SIZE,
  EXTRA_MEMBER_COUNT,
  MEMBER_ORNAMENT_COUNT,
  MEMBER_ORNAMENT_SIZE,
  wrapAngle,
} from './ornamentAllocation'
import { COMMUNITY_ORNAMENT_SIZE, type OrnamentSlot } from './layout'

export { BASE_ORNAMENT_COUNT, BASE_ORNAMENT_SIZE, EXTRA_MEMBER_COUNT, MEMBER_ORNAMENT_COUNT, MEMBER_ORNAMENT_SIZE, COMMUNITY_ORNAMENT_SIZE }

/** Community ornaments the main tree shows in addition to its 32 featured members. */
export const MAIN_COMMUNITY_CAPACITY = CAPACITY_PER_TREE - MEMBER_ORNAMENT_COUNT

const withIds = (list: typeof SLOTS_GENERATED.main.community): OrnamentSlot[] => list.map((s, i) => ({ ...s, id: i }))
const allocation = allocateMainTree(
  { community: withIds(SLOTS_GENERATED.main.community), base: withIds(SLOTS_GENERATED.main.base), preview: withIds(SLOTS_GENERATED.main.preview) },
  MAIN_COMMUNITY_CAPACITY,
  MAIN_DECOR_LIMIT,
)

export const MEMBER_SLOTS: OrnamentSlot[] = allocation.members
/** 16 extra member slots on the main tree (p34…p49) — unused-tail slots, no existing ornament moves. */
export const EXTRA_MEMBER_SLOTS: OrnamentSlot[] = allocation.extraMembers
/** MEMBER_SLOTS followed by EXTRA_MEMBER_SLOTS: index = RegistryOrnament.memberIndex. */
export const ALL_MEMBER_SLOTS: OrnamentSlot[] = [...MEMBER_SLOTS, ...EXTRA_MEMBER_SLOTS]
export const BASE_SLOTS: OrnamentSlot[] = allocation.base
export const MAIN_COMMUNITY_SLOTS: OrnamentSlot[] = allocation.community
export const MAIN_DECOR_SLOTS: OrnamentSlot[] = allocation.decor
