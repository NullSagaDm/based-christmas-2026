// Mobile render budget — how much internal resolution the 3D village may use on a phone.
//
// Root cause of the blurry mobile overview (fixed here): the "low" quality tier — which every
// touch phone enters automatically — capped the renderer's device pixel ratio at 1.15. Phones
// have 2–3.5× displays, so the whole WebGL scene was drawn into a drawing buffer barely larger
// than the CSS viewport (e.g. 448 × 970 for a 390 × 844 @3× screen) and then upscaled 2.6× by
// the browser, with MSAA disabled. Character sprites (the sharpest, most detailed artwork on
// screen) suffered the most, especially in the zoomed-out overview.
//
// The budget below keeps the internal resolution close to the physical display on devices that
// can afford it (never below 1× CSS pixels), using only cheap capability hints:
//   • navigator.hardwareConcurrency (CPU threads),
//   • navigator.deviceMemory (GB, Chromium; unknown on iOS Safari → treated as "enough"),
//   • window.devicePixelRatio (never render above the display's own pixel ratio).
// Scene's AutoQuality then acts as a safety valve: if two consecutive 3-second windows measure
// below 24 fps it lowers the pixel ratio in 0.25 steps (down to 1×), so weak phones trade
// resolution only when they actually struggle; the scene's expensive secondary effects
// (shadows, high-res reflections, live shadows, bloom-like layers) are already off on the
// mobile tier, putting character clarity ahead of them.

export interface RenderBudget {
  /** true for touch phones / narrow touch devices (the same test App uses for the low tier) */
  mobile: boolean
  /** Starting upper bound for the renderer's device pixel ratio on the mobile (low) tier. */
  maxDpr: number
  /** Whether MSAA is enabled on the mobile tier (alpha-cutout sprite edges need clean AA). */
  antialias: boolean
  /** Smallest pixel ratio the adaptive governor may step down to. Never below 1× CSS pixels. */
  minDpr: number
}

/** Width (CSS px) below which a coarse-pointer device is treated as a phone. */
export const MOBILE_MAX_WIDTH = 820

/** Desktop low-tier bounds — unchanged from before (desktop high is [1, 1.75]). */
export const DESKTOP_LOW_DPR: [number, number] = [0.8, 1.15]

export function detectRenderBudget(): RenderBudget {
  const desktopLow: RenderBudget = { mobile: false, maxDpr: DESKTOP_LOW_DPR[1], antialias: false, minDpr: DESKTOP_LOW_DPR[0] }
  if (typeof window === 'undefined') return desktopLow
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const mobile = coarse && window.innerWidth < MOBILE_MAX_WIDTH
  if (!mobile) return desktopLow

  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = Number(nav.hardwareConcurrency) || 4
  // deviceMemory is undefined on iOS Safari and Firefox: treat "unknown" as adequate when the
  // CPU hint is good, instead of punishing those browsers with the lowest cap.
  const mem = Number(nav.deviceMemory) || 0
  const dpr = Math.max(1, Number(window.devicePixelRatio) || 1)

  // Capability hints → starting resolution cap (AutoQuality lowers it if the device struggles):
  //   capable (6+ threads and 4+ GB, or 6+ threads where memory is unknown), OR a high-density
  //     display (DPR ≥ 2.5) on a 4+ thread device with enough/unknown memory: 2.0×
  //   typical (4+ threads, lower-density display): 1.75×
  //   low-end (fewer threads or ≤ 2 GB): 1.5×
  let maxDpr = 1.5
  const enoughMem = mem === 0 || mem >= 4
  if ((cores >= 6 && enoughMem) || (cores >= 4 && dpr >= 2.5 && enoughMem)) maxDpr = 2
  else if (cores >= 4) maxDpr = 1.75
  maxDpr = Math.max(1, Math.min(maxDpr, dpr))

  return { mobile: true, maxDpr, antialias: true, minDpr: 1 }
}

/** DPR step applied by the adaptive governor when frames are measurably slow. */
export const DPR_STEP = 0.25

/** Next lower pixel-ratio cap (never below `min`). */
export function nextLowerDpr(cap: number, min: number): number {
  return Math.max(min, Math.round((cap - DPR_STEP) * 100) / 100)
}
