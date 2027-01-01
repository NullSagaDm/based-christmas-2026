// Gift boxes ringing the main tree (Phase 1.1) — shared by the renderer and the village layout audit.

export interface GiftSpec {
  angle: number
  radius: number
  w: number
  h: number
  d: number
  box: string
  ribbon: string
  rotY: number
  bob: boolean
}

export const GIFT_SPECS: GiftSpec[] = [
  { angle: -0.92, radius: 5.55, w: 1.25, h: 0.95, d: 1.15, box: '#d62839', ribbon: '#ffd166', rotY: 0.4, bob: false },
  { angle: -0.64, radius: 4.55, w: 0.95, h: 0.8, d: 0.9, box: '#2f6bff', ribbon: '#f4f8ff', rotY: -0.25, bob: true },
  { angle: -0.36, radius: 6.0, w: 1.45, h: 1.1, d: 1.3, box: '#1f8a55', ribbon: '#e04444', rotY: 0.2, bob: false },
  { angle: -0.12, radius: 4.35, w: 0.85, h: 0.72, d: 0.82, box: '#f2c14e', ribbon: '#b3262e', rotY: 0.55, bob: false },
  { angle: 0.14, radius: 5.3, w: 1.15, h: 0.9, d: 1.1, box: '#7b4fd6', ribbon: '#ffd166', rotY: -0.35, bob: false },
  { angle: 0.42, radius: 6.1, w: 1.2, h: 1.0, d: 1.05, box: '#f0a6c2', ribbon: '#f4f8ff', rotY: 0.12, bob: true },
  { angle: 0.68, radius: 4.75, w: 0.9, h: 0.78, d: 0.9, box: '#8fe3c8', ribbon: '#d62839', rotY: -0.5, bob: false },
  { angle: 0.94, radius: 5.9, w: 1.35, h: 1.18, d: 1.2, box: '#3f7bff', ribbon: '#ffd166', rotY: 0.3, bob: false },
  { angle: 1.38, radius: 5.15, w: 1.0, h: 0.86, d: 0.95, box: '#ff9a4a', ribbon: '#2f9a62', rotY: 0.7, bob: false },
  { angle: 2.45, radius: 4.9, w: 1.2, h: 0.95, d: 1.1, box: '#c9d6ee', ribbon: '#3f7bff', rotY: -0.2, bob: false },
  { angle: -1.5, radius: 5.35, w: 1.05, h: 0.85, d: 1.0, box: '#e04444', ribbon: '#f4f8ff', rotY: 0.9, bob: false },
  { angle: -2.55, radius: 5.5, w: 1.3, h: 1.05, d: 1.2, box: '#2a9d8f', ribbon: '#ffd166', rotY: -0.4, bob: false },
  { angle: 3.08, radius: 4.6, w: 0.9, h: 0.74, d: 0.88, box: '#9d7bff', ribbon: '#f0a6c2', rotY: 0.2, bob: false },
]

export function snowMoundY(r: number): number {
  const R = 8.0
  if (r >= R) return 0
  return Math.max(0, -0.58 + 0.15 * Math.sqrt(R * R - r * r))
}

// Smaller gift boxes scattered around the village (tree feet, cottage corners, bench sides,
// the open snow fields). Rendered by scene/Gifts.tsx and registered as obstacles.
export interface ScatterGift {
  x: number
  z: number
  w: number
  h: number
  d: number
  box: string
  ribbon: string
  rotY: number
}

export const SCATTER_GIFTS: ScatterGift[] = [
  // foot of Community Tree II
  { x: -9.5, z: 2.8, w: 0.62, h: 0.5, d: 0.58, box: '#d62839', ribbon: '#ffd166', rotY: 0.4 },
  { x: -8.95, z: 3.3, w: 0.42, h: 0.36, d: 0.4, box: '#3f7bff', ribbon: '#f4f8ff', rotY: -0.5 },
  { x: -9.75, z: 3.65, w: 0.75, h: 0.6, d: 0.7, box: '#1f8a55', ribbon: '#e04444', rotY: 0.15 },
  // foot of Community Tree III
  { x: 10.3, z: 2.2, w: 0.6, h: 0.48, d: 0.56, box: '#f2c14e', ribbon: '#b3262e', rotY: -0.3 },
  { x: 10.85, z: 1.8, w: 0.42, h: 0.34, d: 0.4, box: '#7b4fd6', ribbon: '#ffd166', rotY: 0.6 },
  { x: 10.0, z: 2.95, w: 0.52, h: 0.44, d: 0.5, box: '#f0a6c2', ribbon: '#f4f8ff', rotY: 0.2 },
  // side of the right cottage
  { x: 18.6, z: 8.2, w: 0.7, h: 0.55, d: 0.65, box: '#2a9d8f', ribbon: '#ffd166', rotY: 0.3 },
  { x: 19.25, z: 7.7, w: 0.45, h: 0.4, d: 0.45, box: '#ff9a4a', ribbon: '#2f9a62', rotY: -0.4 },
  { x: 18.05, z: 8.75, w: 0.5, h: 0.4, d: 0.46, box: '#e04444', ribbon: '#f4f8ff', rotY: 0.8 },
  // open snow field, front-left
  { x: -19.6, z: 19.6, w: 0.95, h: 0.75, d: 0.85, box: '#3f7bff', ribbon: '#ffd166', rotY: 0.3 },
  { x: -20.25, z: 20.15, w: 0.62, h: 0.5, d: 0.6, box: '#d62839', ribbon: '#f4f8ff', rotY: -0.2 },
  { x: -19.0, z: 20.3, w: 0.5, h: 0.42, d: 0.48, box: '#9d7bff', ribbon: '#f0a6c2', rotY: 0.7 },
  // open snow field, front-right
  { x: 19.45, z: 21.6, w: 0.9, h: 0.72, d: 0.82, box: '#c9d6ee', ribbon: '#3f7bff', rotY: -0.25 },
  { x: 20.05, z: 21.15, w: 0.58, h: 0.46, d: 0.55, box: '#ff9a4a', ribbon: '#d62839', rotY: 0.5 },
  { x: 18.8, z: 22.2, w: 0.66, h: 0.52, d: 0.6, box: '#8fe3c8', ribbon: '#d62839', rotY: 0.1 },
  // right field near the bench
  { x: 21.6, z: 9.4, w: 0.56, h: 0.46, d: 0.52, box: '#8b1e3f', ribbon: '#ffd166', rotY: 0.2 },
  { x: 21.35, z: 10.15, w: 0.4, h: 0.34, d: 0.38, box: '#2f9a62', ribbon: '#f4f8ff', rotY: -0.6 },
  // left field near the bench
  { x: -19.75, z: 15.9, w: 0.5, h: 0.42, d: 0.46, box: '#ffd166', ribbon: '#b3262e', rotY: 0.4 },
  // near the front-left approach
  { x: -12.8, z: 21.9, w: 0.6, h: 0.48, d: 0.55, box: '#d62839', ribbon: '#ffd166', rotY: 0.5 },
  // right mid-field
  { x: 9.6, z: 6.6, w: 0.46, h: 0.38, d: 0.44, box: '#f4f8ff', ribbon: '#d62839', rotY: -0.3 },
  // beside the main path, front-right
  { x: 7.9, z: 22.6, w: 0.5, h: 0.4, d: 0.46, box: '#2f6bff', ribbon: '#ffd166', rotY: 0.3 },
  // beside the main path, front-left (pair)
  { x: -6.6, z: 23.6, w: 0.72, h: 0.58, d: 0.66, box: '#b3262e', ribbon: '#f4f8ff', rotY: -0.3 },
  { x: -7.25, z: 23.15, w: 0.44, h: 0.36, d: 0.42, box: '#ffcf4a', ribbon: '#3f7bff', rotY: 0.55 },
]
