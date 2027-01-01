// WebGL capability probe + renderer error helpers (Phase 1.2 §20).
// A missing WebGL context must never leave the visitor on a blank dark page.

export type WebGLProblem = 'unavailable' | 'error' | 'lost'

/** Try to create a throw-away WebGL context. Returns false when the browser/device cannot. */
export function detectWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 16
    const attrs: WebGLContextAttributes = { failIfMajorPerformanceCaveat: false, antialias: false, depth: true }
    const gl = (c.getContext('webgl2', attrs) || c.getContext('webgl', attrs) || c.getContext('experimental-webgl', attrs)) as WebGLRenderingContext | null
    if (!gl) return false
    const lose = gl.getExtension('WEBGL_lose_context')
    lose?.loseContext()
    return true
  } catch {
    return false
  }
}

/** True when an error message is about WebGL context creation / renderer start-up. */
export function isWebGLCreationError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '')
  return /webgl|context|three\.webglrenderer|getContext/i.test(msg)
}
