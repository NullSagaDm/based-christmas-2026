// Single source of truth for a Christmas tree's shape (Phase 1.1).
// The organic foliage builder, fairy lights, garlands, snow pads, ornaments and
// the placement planner all read these formulas, so everything sits on the same
// branches. Community trees reuse the same profile at a smaller scale.

export const TREE = {
  tiers: 10,
  bottomRimY: 1.55,
  tierStep: 1.5,
  baseRimRadius: 5.7,
  tipRadius: 0.16,
  skirtHeight: 2.6,
  lastSkirtHeight: 1.95,
  trunkTop: 2.2,
  starY: 18.0,
  radialSegments: 60,
} as const

export interface TreeTier {
  index: number
  rimY: number
  topY: number
  rimR: number
  topR: number
  phase: number
  branches: number
}

function buildTiers(): TreeTier[] {
  const out: TreeTier[] = []
  const n = TREE.tiers
  for (let i = 0; i < n; i++) {
    const k = i / n
    const rimY = TREE.bottomRimY + i * TREE.tierStep
    const topY = rimY + (i === n - 1 ? TREE.lastSkirtHeight : TREE.skirtHeight)
    const rimR = TREE.tipRadius + (TREE.baseRimRadius - TREE.tipRadius) * Math.pow(1 - k, 1.12)
    out.push({
      index: i,
      rimY,
      topY,
      rimR,
      topR: 0.2,
      phase: i * 0.61 + (i % 3) * 0.23,
      branches: Math.max(7, Math.round(7 + rimR * 3.1)),
    })
  }
  for (let i = 0; i < n; i++) {
    out[i].topR = i === n - 1 ? TREE.tipRadius : Math.max(0.16, out[i + 1].rimR * 0.42)
  }
  return out
}

export const TIERS: TreeTier[] = buildTiers()

export const TREE_TOP_Y = TIERS[TIERS.length - 1].topY

/** Mean surface radius of a tier at parameter v (0 = top / trunk side, 1 = rim). */
export function tierSurfaceRadius(tier: TreeTier, v: number): number {
  const vv = Math.max(0, Math.min(1, v))
  return tier.topR + (tier.rimR - tier.topR) * Math.pow(vv, 0.84)
}

/** Height of the tier surface at parameter v. Bough tips droop a little. */
export function tierSurfaceY(tier: TreeTier, v: number, droop = 0.3): number {
  const vv = Math.max(0, Math.min(1, v))
  return tier.topY - (tier.topY - tier.rimY) * vv - droop * vv * vv
}

/** Point on a tier surface. theta = 0 points toward +Z (the default camera side). */
export function tierPoint(tier: TreeTier, theta: number, v: number): { x: number; y: number; z: number } {
  const r = tierSurfaceRadius(tier, v)
  return { x: Math.sin(theta) * r, y: tierSurfaceY(tier, v), z: Math.cos(theta) * r }
}

/**
 * Outer silhouette radius of the whole tree at height y (slightly inside the
 * branch tips). Used to wrap garlands, lights and camera collision.
 */
export function envelopeRadiusAt(y: number): number {
  let best: number = TREE.tipRadius
  for (const tier of TIERS) {
    if (y > tier.topY + 0.25 || y < tier.rimY - 0.55) continue
    const v = Math.max(0.02, Math.min(1.05, (tier.topY - y) / (tier.topY - tier.rimY)))
    const r = tierSurfaceRadius(tier, Math.min(1, v)) * 0.94
    if (r > best) best = r
  }
  return best
}

/** The 3D outline of a 5-pointed star, centred at the origin. */
export function starShapePoints(outer: number, inner: number, points = 5): Array<[number, number]> {
  const pts: Array<[number, number]> = []
  const n = points * 2
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points
    const r = i % 2 === 0 ? outer : inner
    pts.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  return pts
}

/**
 * Garland / ribbon wraps (Phase 1.2). Shared by the renderer (Trees.tsx) and the
 * ornament planner's obstacle model, so ornaments and ribbons can never overlap.
 */
export const TREE_RIBBONS = [
  { yFrom: 2.05, yTo: TREE.starY - 1.9, turns: 5.0, width: 0.13, phase: 0.55 },
  { yFrom: 2.7, yTo: TREE.starY - 2.3, turns: -3.3, width: 0.085, phase: 2.2 },
] as const
export const TREE_GARLAND = { phase: 1.1, turns: 4.4, yFrom: 2.3, yTo: TREE.starY - 2.0 } as const
export const TREE_LIGHTS_RIG = { yMin: 2.05, yMax: TREE.starY - 1.55, turns: 5.6, strands: 4 } as const
