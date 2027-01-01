// Christmas village — modular tree configuration.
//
// The main Base tree is always present. Community trees are added automatically
// when the registry outgrows a tree's capacity: the village planner fills tree 1
// up to CAPACITY_PER_TREE ornaments, spills into tree 2, then tree 3, and so on.
// Only trees that actually carry ornaments are rendered (no empty forest).
//
// Capacity was chosen through visual + render testing in Phase 1.1:
//   • 0.37-unit glass ornaments keep profile pictures crisp and non-overlapping.
//   • 120 ornaments per tree keep every ornament clearly readable at focus
//     distance while the tree stays lush; the slot planner can physically fit
//     several hundred per tree (inner rings) — raise CAPACITY_PER_TREE to explore.

import type { Vec3 } from './types'

export interface TreeConfig {
  id: string
  name: string
  shortName: string
  /** World position of the trunk base. */
  position: Vec3
  /** Uniform scale relative to the main tree. */
  scale: number
  /** Seed for foliage/branch variation. */
  seed: string
  /** Rotation so the front of the tree faces the clearing. */
  yaw: number
  main: boolean
}

/** Number of community ornaments one tree holds before a new tree is created. */
export const CAPACITY_PER_TREE = 120

export const TREES: TreeConfig[] = [
  { id: 'main', name: 'The Base Tree', shortName: 'Base Tree', position: [0, 0, 0], scale: 1, seed: 'base-main-2026', yaw: 0, main: true },
  { id: 'tree-2', name: 'Community Tree II', shortName: 'Tree II', position: [-11.9, 0, -3.1], scale: 0.74, seed: 'community-tree-2', yaw: 0.4, main: false },
  { id: 'tree-3', name: 'Community Tree III', shortName: 'Tree III', position: [12.1, 0, -3.5], scale: 0.7, seed: 'community-tree-3', yaw: -0.35, main: false },
]

/** Extra tree templates used if the registry ever outgrows the configured village. */
export const EXTRA_TREE_SPOTS: Array<{ position: Vec3; scale: number }> = [
  { position: [-21.5, 0, -12.5], scale: 0.66 },
  { position: [22.0, 0, -12.0], scale: 0.66 },
  { position: [0.0, 0, -21.0], scale: 0.72 },
]

export function getTreeConfig(index: number): TreeConfig {
  if (index < TREES.length) return TREES[index]
  const spot = EXTRA_TREE_SPOTS[(index - TREES.length) % EXTRA_TREE_SPOTS.length]
  const round = Math.floor((index - TREES.length) / EXTRA_TREE_SPOTS.length)
  return {
    id: `tree-${index + 1}`,
    name: `Community Tree ${index + 1}`,
    shortName: `Tree ${index + 1}`,
    position: [spot.position[0] + round * 3.3, 0, spot.position[2] - round * 3.1],
    scale: spot.scale,
    seed: `community-tree-${index + 1}`,
    yaw: index * 0.7,
    main: false,
  }
}
