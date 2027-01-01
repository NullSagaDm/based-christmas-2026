// Crisp illustrated faces for the community characters (Phase 1.1).
// Each character's face is painted to a transparent canvas (anime eyes, expressions,
// glasses tints, beards, makeup, pixel-art grids …) and wrapped onto the front of
// the 3D head as a decal. This keeps the 3D construction toy-like while giving
// every character a genuinely individual, recognisable face.

import * as THREE from 'three'
import { hexA } from './textures'

export type EyeStyle = 'anime' | 'dot' | 'sleepy' | 'heart' | 'glow' | 'angry' | 'wide' | 'happy' | 'sharp' | 'none'
export type MouthStyle = 'smile' | 'grin' | 'open' | 'smirk' | 'neutral' | 'frown' | 'cat' | 'smirkOpen' | 'flat' | 'none'
export type BrowStyle = 'none' | 'soft' | 'bold' | 'angry' | 'raised' | 'worried'
export type PixelFace = 'p08' | 'p18' | 'p19' | 'p24' | 'p25' | 'p26' | 'p27' | 'p28' | 'p29' | 'p31mask'

export interface FaceSpec {
  eyes: EyeStyle
  eyeColor: string
  iris?: string
  glow?: string
  eyeSize?: number
  eyeGap?: number
  eyeY?: number
  brows?: BrowStyle
  browColor?: string
  mouth?: MouthStyle
  mouthColor?: string
  mouthY?: number
  mouthWidth?: number
  blush?: number
  blushColor?: string
  // 2D facial hair / makeup painted into the decal
  goatee?: string
  mustache?: string
  fullBeard?: string
  lipstick?: string
  facePaint?: 'joker' | 'p03paint' | 'freckles' | 'clownRed'
  pixel?: PixelFace
}

const W = 512
const H = 512
const cache = new Map<string, THREE.CanvasTexture>()

function ctx2d(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  return [c, ctx]
}

function texFrom(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(cx, cy + s * 0.9)
  ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.7, cy - s * 1.15, cx, cy - s * 0.35)
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.15, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9)
  ctx.closePath()
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 === 0 ? r : r * 0.45
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

function drawAnimeEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, s: FaceSpec, flip: number, sharp = false) {
  // sclera
  ctx.save()
  ctx.beginPath()
  if (sharp) {
    ctx.moveTo(cx - flip * rx * 1.12, cy - ry * 0.1)
    ctx.quadraticCurveTo(cx - flip * rx * 0.2, cy - ry * 1.05, cx + flip * rx * 1.12, cy - ry * 0.42)
    ctx.quadraticCurveTo(cx + flip * rx * 0.4, cy + ry * 0.92, cx - flip * rx * 1.12, cy - ry * 0.1)
  } else {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  }
  ctx.closePath()
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.clip()
  // iris
  const iris = s.iris ?? s.eyeColor
  const g = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry)
  g.addColorStop(0, shade(iris, -0.35))
  g.addColorStop(0.55, iris)
  g.addColorStop(1, shade(iris, 0.35))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy + ry * 0.06, rx * 0.72, ry * 0.86, 0, 0, Math.PI * 2)
  ctx.fill()
  // pupil
  ctx.fillStyle = shade(s.eyeColor, -0.6)
  ctx.beginPath()
  ctx.ellipse(cx, cy + ry * 0.08, rx * 0.32, ry * 0.44, 0, 0, Math.PI * 2)
  ctx.fill()
  // lower glow
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + ry * 0.55, rx * 0.42, ry * 0.2, 0, 0, Math.PI * 2)
  ctx.fill()
  // highlights
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(cx - rx * 0.3, cy - ry * 0.38, rx * 0.27, ry * 0.27, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx + rx * 0.32, cy + ry * 0.3, rx * 0.12, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  // upper lash line
  ctx.strokeStyle = '#1c1414'
  ctx.lineWidth = ry * 0.3
  ctx.beginPath()
  if (sharp) {
    ctx.moveTo(cx - flip * rx * 1.16, cy - ry * 0.08)
    ctx.quadraticCurveTo(cx - flip * rx * 0.2, cy - ry * 1.06, cx + flip * rx * 1.2, cy - ry * 0.42)
  } else {
    ctx.ellipse(cx, cy, rx * 1.03, ry * 1.03, 0, Math.PI * 1.08, Math.PI * 1.92)
  }
  ctx.stroke()
  // lower lid hint
  ctx.strokeStyle = 'rgba(40,24,24,0.55)'
  ctx.lineWidth = ry * 0.1
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx * 0.92, ry * 0.98, 0, Math.PI * 0.2, Math.PI * 0.8)
  ctx.stroke()
}

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const num = parseInt(full, 16)
  let r = (num >> 16) & 255
  let g = (num >> 8) & 255
  let b = num & 255
  if (amt >= 0) {
    r = r + (255 - r) * amt
    g = g + (255 - g) * amt
    b = b + (255 - b) * amt
  } else {
    r *= 1 + amt
    g *= 1 + amt
    b *= 1 + amt
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
}

function drawEye(ctx: CanvasRenderingContext2D, side: -1 | 1, s: FaceSpec) {
  const gap = (s.eyeGap ?? 90) * side
  const cx = 256 + gap
  const cy = s.eyeY ?? 222
  const scale = s.eyeSize ?? 1
  const style = s.eyes
  if (style === 'none') return
  ctx.save()
  if (style === 'anime' || style === 'sharp') {
    drawAnimeEye(ctx, cx, cy, 46 * scale, 54 * scale, s, side, style === 'sharp')
  } else if (style === 'dot') {
    ctx.fillStyle = '#1a1414'
    ctx.beginPath()
    ctx.ellipse(cx, cy, 26 * scale, 30 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx - 8 * scale, cy - 10 * scale, 9 * scale, 0, Math.PI * 2)
    ctx.fill()
  } else if (style === 'wide') {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(cx, cy, 42 * scale, 46 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#1a1414'
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.fillStyle = '#181418'
    ctx.beginPath()
    ctx.arc(cx + side * 4, cy + 4, 23 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx + side * 4 - 7, cy - 4, 8 * scale, 0, Math.PI * 2)
    ctx.fill()
  } else if (style === 'sleepy') {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 6, 40 * scale, 30 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = s.eyeColor
    ctx.beginPath()
    ctx.arc(cx + side * 3, cy + 10, 20 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1a1414'
    ctx.beginPath()
    ctx.arc(cx + side * 3, cy + 10, 10 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#1a1414'
    ctx.lineWidth = 11
    ctx.beginPath()
    ctx.moveTo(cx - 46 * scale, cy - 6)
    ctx.quadraticCurveTo(cx, cy - 20, cx + 46 * scale, cy - 6)
    ctx.stroke()
  } else if (style === 'heart') {
    ctx.fillStyle = s.eyeColor
    ctx.strokeStyle = shade(s.eyeColor, -0.35)
    ctx.lineWidth = 8
    heart(ctx, cx, cy, 40 * scale)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath()
    ctx.ellipse(cx - 14 * scale, cy - 14 * scale, 10 * scale, 6 * scale, -0.5, 0, Math.PI * 2)
    ctx.fill()
  } else if (style === 'glow') {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 62 * scale)
    const glow = s.glow ?? s.eyeColor
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.25, glow)
    g.addColorStop(0.6, hexA(glow, 0.5))
    g.addColorStop(1, hexA(glow, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, 62 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0d1a26'
    ctx.beginPath()
    ctx.ellipse(cx, cy, 30 * scale, 34 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.ellipse(cx, cy, 19 * scale, 23 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx - 6 * scale, cy - 8 * scale, 7 * scale, 0, Math.PI * 2)
    ctx.fill()
  } else if (style === 'angry') {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(cx, cy, 40 * scale, 38 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = s.eyeColor
    ctx.beginPath()
    ctx.arc(cx, cy + 2, 24 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#141010'
    ctx.beginPath()
    ctx.arc(cx, cy + 2, 12 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx - 8 * scale, cy - 7 * scale, 7 * scale, 0, Math.PI * 2)
    ctx.fill()
    // heavy upper lid slanting toward the nose
    ctx.fillStyle = '#2a1c1a'
    ctx.beginPath()
    ctx.moveTo(cx - side * 44 * scale, cy - 40 * scale)
    ctx.lineTo(cx + side * 46 * scale, cy - 16 * scale)
    ctx.lineTo(cx + side * 46 * scale, cy - 44 * scale)
    ctx.closePath()
    ctx.fill()
  } else if (style === 'happy') {
    ctx.strokeStyle = '#1a1414'
    ctx.lineWidth = 14
    ctx.beginPath()
    ctx.arc(cx, cy + 14 * scale, 34 * scale, Math.PI * 1.12, Math.PI * 1.88)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBrows(ctx: CanvasRenderingContext2D, s: FaceSpec) {
  if (!s.brows || s.brows === 'none' || s.eyes === 'none') return
  const gap = s.eyeGap ?? 90
  const y = (s.eyeY ?? 222) - 74 * (s.eyeSize ?? 1)
  ctx.strokeStyle = s.browColor ?? '#2a1c18'
  ctx.lineWidth = 14
  for (const side of [-1, 1] as const) {
    const cx = 256 + side * gap
    ctx.beginPath()
    if (s.brows === 'angry') {
      ctx.moveTo(cx - side * 46, y - 16)
      ctx.lineTo(cx + side * 42, y + 12)
    } else if (s.brows === 'raised') {
      ctx.moveTo(cx - side * 44, y + 4)
      ctx.quadraticCurveTo(cx, y - 26, cx + side * 46, y + 2)
    } else if (s.brows === 'worried') {
      ctx.moveTo(cx - side * 44, y - 12)
      ctx.lineTo(cx + side * 40, y + 14)
    } else if (s.brows === 'bold') {
      ctx.lineWidth = 22
      ctx.moveTo(cx - 48, y + 4)
      ctx.quadraticCurveTo(cx, y - 16, cx + 48, y + 4)
    } else {
      ctx.moveTo(cx - 40, y + 2)
      ctx.quadraticCurveTo(cx, y - 16, cx + 42, y + 2)
    }
    ctx.stroke()
  }
}

function drawMouth(ctx: CanvasRenderingContext2D, s: FaceSpec) {
  const style = s.mouth ?? 'smile'
  if (style === 'none') return
  const cx = 256
  const cy = s.mouthY ?? 346
  const w = (s.mouthWidth ?? 1) * 48
  const col = s.mouthColor ?? '#5a2a26'
  ctx.save()
  if (style === 'smile') {
    ctx.strokeStyle = col
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.moveTo(cx - w, cy - 6)
    ctx.quadraticCurveTo(cx, cy + 30, cx + w, cy - 6)
    ctx.stroke()
  } else if (style === 'grin') {
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = col
    ctx.lineWidth = 11
    ctx.beginPath()
    ctx.moveTo(cx - w * 1.15, cy - 10)
    ctx.quadraticCurveTo(cx, cy + 46, cx + w * 1.15, cy - 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (style === 'open') {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.ellipse(cx, cy + 8, w * 0.62, 30, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ff8f8f'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 22, w * 0.36, 12, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (style === 'smirk' || style === 'smirkOpen') {
    ctx.strokeStyle = col
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.moveTo(cx - w, cy + 4)
    ctx.quadraticCurveTo(cx + w * 0.3, cy + 26, cx + w * 1.1, cy - 14)
    ctx.stroke()
    if (style === 'smirkOpen') {
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.moveTo(cx - w * 0.5, cy + 6)
      ctx.quadraticCurveTo(cx + w * 0.4, cy + 30, cx + w * 0.95, cy - 8)
      ctx.quadraticCurveTo(cx + w * 0.2, cy + 4, cx - w * 0.5, cy + 6)
      ctx.fill()
    }
  } else if (style === 'neutral' || style === 'flat') {
    ctx.strokeStyle = col
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.7, cy + 6)
    ctx.lineTo(cx + w * 0.7, cy + 6)
    ctx.stroke()
  } else if (style === 'frown') {
    ctx.strokeStyle = col
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.8, cy + 18)
    ctx.quadraticCurveTo(cx, cy - 16, cx + w * 0.8, cy + 18)
    ctx.stroke()
  } else if (style === 'cat') {
    ctx.strokeStyle = col
    ctx.lineWidth = 11
    ctx.beginPath()
    ctx.moveTo(cx - w, cy)
    ctx.quadraticCurveTo(cx - w * 0.5, cy + 24, cx, cy)
    ctx.quadraticCurveTo(cx + w * 0.5, cy + 24, cx + w, cy)
    ctx.stroke()
  }
  ctx.restore()
}

function drawExtras(ctx: CanvasRenderingContext2D, s: FaceSpec) {
  // blush
  if (s.blush) {
    for (const side of [-1, 1]) {
      const g = ctx.createRadialGradient(256 + side * 150, 300, 2, 256 + side * 150, 300, 54)
      g.addColorStop(0, hexA(s.blushColor ?? '#ff8f96', 0.6 * s.blush))
      g.addColorStop(1, hexA(s.blushColor ?? '#ff8f96', 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(256 + side * 150, 300, 60, 38, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (s.fullBeard) {
    ctx.fillStyle = s.fullBeard
    ctx.beginPath()
    ctx.moveTo(110, 260)
    ctx.quadraticCurveTo(100, 430, 256, 500)
    ctx.quadraticCurveTo(412, 430, 402, 260)
    ctx.quadraticCurveTo(380, 330, 330, 320)
    ctx.quadraticCurveTo(300, 300, 256, 330)
    ctx.quadraticCurveTo(212, 300, 182, 320)
    ctx.quadraticCurveTo(132, 330, 110, 260)
    ctx.closePath()
    ctx.fill()
  }
  if (s.goatee) {
    ctx.fillStyle = s.goatee
    ctx.beginPath()
    ctx.ellipse(256, 420, 56, 66, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(196, 352)
    ctx.quadraticCurveTo(256, 384, 316, 352)
    ctx.quadraticCurveTo(316, 396, 256, 392)
    ctx.quadraticCurveTo(196, 396, 196, 352)
    ctx.fill()
  }
  if (s.mustache) {
    ctx.fillStyle = s.mustache
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(256 + side * 46, 336, 56, 22, side * 0.32, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (s.facePaint === 'joker') {
    // blue diamond eyes + red brow arcs + red clown nose + wide red grin
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(256 + side * (s.eyeGap ?? 90), (s.eyeY ?? 222) - 34)
      ctx.rotate(side * 0.25)
      ctx.fillStyle = '#2f5bff'
      ctx.beginPath()
      ctx.moveTo(0, -54)
      ctx.lineTo(46, 0)
      ctx.lineTo(0, 54)
      ctx.lineTo(-46, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      ctx.strokeStyle = '#d92626'
      ctx.lineWidth = 16
      ctx.beginPath()
      ctx.arc(256 + side * 96, 150, 52, Math.PI * (side > 0 ? 1.15 : 1.25), Math.PI * (side > 0 ? 1.75 : 1.85))
      ctx.stroke()
      // blue tail under the eye
      ctx.fillStyle = '#2f5bff'
      ctx.beginPath()
      ctx.moveTo(256 + side * 90, 268)
      ctx.lineTo(256 + side * 138, 300)
      ctx.lineTo(256 + side * 88, 312)
      ctx.closePath()
      ctx.fill()
    }
    const g = ctx.createRadialGradient(256, 296, 4, 256, 296, 40)
    g.addColorStop(0, '#ff5a5a')
    g.addColorStop(1, '#c4161c')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(256, 298, 34, 0, Math.PI * 2)
    ctx.fill()
  }
  if (s.facePaint === 'p03paint') {
    ctx.strokeStyle = '#c8371e'
    ctx.lineWidth = 12
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(126 + i * 4, 268 + i * 34)
      ctx.quadraticCurveTo(168, 280 + i * 34, 196, 262 + i * 34)
      ctx.stroke()
    }
  }
  if (s.facePaint === 'freckles') {
    ctx.fillStyle = 'rgba(120,70,40,0.55)'
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(256 + side * (112 + (i % 3) * 20), 290 + Math.floor(i / 3) * 18 + (i % 2) * 4, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

// ── Pixel-art faces ─────────────────────────────────────────────────────────────
function px(ctx: CanvasRenderingContext2D, gx: number, gy: number, w: number, h: number, color: string, cell: number) {
  ctx.fillStyle = color
  ctx.fillRect(gx * cell, gy * cell, w * cell, h * cell)
}

function drawPixelFace(ctx: CanvasRenderingContext2D, kind: PixelFace) {
  const N = 16
  const cell = W / N
  const R = (x: number, y: number, w: number, h: number, c: string) => px(ctx, x, y, w, h, c, cell)
  if (kind === 'p08') {
    // pale man, dark short hair, blue-sky palette
    R(4, 1, 8, 1, '#1f1a18'); R(3, 2, 10, 1, '#1f1a18'); R(2, 3, 2, 4, '#2a221e'); R(12, 3, 2, 3, '#2a221e')
    R(4, 2, 8, 1, '#3a2a20')
    R(4, 3, 8, 8, '#f2c9a4'); R(3, 4, 1, 5, '#e0b48c'); R(12, 4, 1, 5, '#e0b48c')
    R(4, 11, 8, 2, '#e8b890'); R(5, 13, 6, 2, '#d9a67e')
    R(5, 6, 2, 2, '#3a2a22'); R(9, 6, 2, 2, '#3a2a22') // eyes
    R(6, 8, 1, 1, '#c89068'); R(9, 8, 1, 1, '#c89068') // nose
    R(6, 10, 4, 1, '#6a3a2a') // mouth
    R(5, 5, 2, 1, '#2a1f1a'); R(9, 5, 2, 1, '#2a1f1a') // brows
  } else if (kind === 'p18') {
    // white owl face w/ red-pink pixel glasses & grey beak
    R(3, 3, 10, 9, '#f6f4f0'); R(4, 2, 8, 1, '#f6f4f0'); R(4, 12, 8, 1, '#e2ddd6')
    R(2, 6, 3, 3, '#e8455a'); R(11, 6, 3, 3, '#e8455a')
    R(3, 7, 1, 1, '#ffd0c8'); R(12, 7, 1, 1, '#ffd0c8')
    R(4, 7, 2, 1, '#2a1f26'); R(10, 7, 2, 1, '#2a1f26')
    R(7, 7, 2, 4, '#6a6a72'); R(7, 10, 2, 1, '#4a4a52')
    R(3, 4, 3, 1, '#8a8a92'); R(10, 4, 3, 1, '#8a8a92')
  } else if (kind === 'p19') {
    // tan man, black hair, cyan glasses, dark goatee
    R(4, 1, 8, 2, '#1e1a18'); R(3, 2, 2, 3, '#1e1a18'); R(11, 2, 2, 3, '#1e1a18'); R(5, 2, 6, 1, '#3a302c')
    R(4, 3, 8, 8, '#dba274'); R(3, 4, 1, 5, '#c48c60'); R(12, 4, 1, 5, '#c48c60'); R(4, 11, 8, 2, '#c48c60')
    R(4, 6, 3, 2, '#79e6f2'); R(9, 6, 3, 2, '#79e6f2'); R(7, 6, 2, 1, '#0f1418')
    R(4, 5, 3, 1, '#1a1414'); R(9, 5, 3, 1, '#1a1414')
    R(6, 9, 4, 1, '#4a1f1a') // mouth
    R(5, 10, 6, 1, '#1a1414'); R(6, 11, 4, 2, '#1a1414'); R(7, 13, 2, 1, '#1a1414') // goatee
  } else if (kind === 'p24') {
    // peach man, dark brown hair, open mouth
    R(4, 1, 8, 2, '#3a2a22'); R(3, 2, 2, 3, '#3a2a22'); R(11, 2, 2, 3, '#3a2a22'); R(5, 2, 6, 1, '#4d3a2e')
    R(4, 3, 8, 8, '#f2c29c'); R(3, 4, 1, 5, '#e0ad86'); R(12, 4, 1, 5, '#e0ad86'); R(4, 11, 8, 2, '#dba57c')
    R(5, 6, 2, 2, '#2a1a14'); R(9, 6, 2, 2, '#2a1a14')
    R(7, 8, 2, 1, '#c08860')
    R(6, 10, 4, 2, '#1a1210') // open mouth
  } else if (kind === 'p25') {
    // grey-brown hair, magenta pixel glasses, cigarette, blue-grey bg
    R(4, 1, 8, 2, '#6a6a6a'); R(3, 2, 2, 4, '#5a5a5a'); R(11, 2, 2, 3, '#5a5a5a'); R(5, 2, 4, 1, '#9a9a9a')
    R(4, 3, 8, 8, '#dba678'); R(3, 5, 1, 4, '#c48c60'); R(12, 5, 1, 4, '#c48c60'); R(4, 11, 8, 2, '#c48c60')
    R(4, 6, 3, 2, '#c43c8a'); R(9, 6, 3, 2, '#c43c8a'); R(5, 7, 1, 1, '#e88ac0'); R(10, 7, 1, 1, '#e88ac0')
    R(6, 9, 3, 1, '#2a1a14')
    R(8, 10, 6, 1, '#f4f4f4'); R(14, 10, 1, 1, '#ff7a2a') // cigarette
    R(13, 6, 1, 3, '#b9c2cc') // smoke
  } else if (kind === 'p26' || kind === 'p27' || kind === 'p28') {
    // black block heads with white pixel features
    const w = '#f4f4f4'
    const drawEyes = (x: number, y: number, c = w) => { R(x, y, 1, 2, c); R(x + 1, y, 1, 2, c); R(x + 4, y, 1, 2, c); R(x + 5, y, 1, 2, c) }
    if (kind === 'p26') {
      R(4, 4, 3, 1, w); R(9, 4, 3, 1, w)
      drawEyes(5, 5)
      R(7, 6, 2, 1, w)
      R(4, 8, 8, 1, w); R(5, 9, 6, 1, w); R(6, 10, 4, 1, w)
      R(6, 11, 4, 1, w); R(7, 12, 2, 1, w)
      R(11, 9, 1, 1, '#2f5bff')
    } else if (kind === 'p27') {
      R(5, 3, 2, 1, w); R(9, 3, 2, 1, w)
      R(5, 6, 2, 2, '#6fe8ff'); R(9, 6, 2, 2, '#6fe8ff')
      R(7, 6, 2, 1, w)
      R(4, 8, 3, 1, w); R(9, 8, 3, 1, w); R(5, 9, 6, 1, w)
      R(6, 10, 4, 1, w); R(7, 11, 2, 1, w)
      R(4, 4, 1, 3, w); R(11, 4, 1, 3, w)
    } else {
      R(4, 4, 4, 1, w); R(8, 4, 4, 1, w)
      R(5, 6, 2, 1, w); R(9, 6, 2, 1, w)
      R(4, 8, 8, 1, w); R(5, 9, 2, 1, w); R(9, 9, 2, 1, w)
      R(6, 10, 4, 1, w); R(7, 11, 2, 1, w)
      R(11, 9, 1, 1, '#2f5bff')
    }
  } else if (kind === 'p29') {
    // blond pixel hair, tan, cigarette with blue tip
    R(3, 1, 10, 2, '#ffe36a'); R(2, 2, 2, 4, '#ffe36a'); R(12, 2, 2, 4, '#ffe36a'); R(4, 0, 3, 1, '#ffe36a'); R(9, 0, 3, 1, '#ffe36a'); R(6, 2, 4, 1, '#f2c94a')
    R(4, 4, 8, 7, '#d9a273'); R(3, 5, 1, 4, '#c48c60'); R(12, 5, 1, 4, '#c48c60'); R(4, 11, 8, 2, '#c48c60')
    R(5, 6, 2, 1, '#4a3020'); R(9, 6, 2, 1, '#4a3020')
    R(6, 8, 1, 1, '#b07a50')
    R(6, 10, 2, 1, '#a8302a')
    R(8, 10, 6, 1, '#8a8a92'); R(14, 10, 1, 1, '#2f6bff')
  } else if (kind === 'p31mask') {
    // pixel-art mask: green leafy crown, red horns, flame ears, red face, yellow eyes
    const leaf = '#52b84a'
    const leafD = '#2f8a3a'
    const leafL = '#8fe07a'
    R(5, 1, 6, 1, leaf); R(4, 2, 8, 1, leafL); R(3, 3, 10, 1, leaf); R(2, 4, 12, 1, leafD); R(2, 5, 12, 1, leaf)
    R(4, 3, 1, 1, leafD); R(8, 2, 1, 1, leafD); R(11, 4, 1, 1, leafL)
    R(5, 0, 1, 1, '#b82a3a'); R(6, 0, 1, 1, '#b82a3a'); R(9, 0, 1, 1, '#b82a3a'); R(10, 0, 1, 1, '#b82a3a'); R(7, 0, 1, 1, '#8a1f2c'); R(8, 0, 1, 1, '#8a1f2c')
    R(1, 5, 2, 1, '#e8503a'); R(0, 6, 2, 1, '#ff7a3a'); R(0, 7, 1, 1, '#e8503a')
    R(13, 5, 2, 1, '#e8503a'); R(14, 6, 2, 1, '#ff7a3a'); R(15, 7, 1, 1, '#e8503a')
    R(3, 6, 10, 2, '#e8524a'); R(3, 8, 10, 5, '#e8524a'); R(4, 13, 8, 1, '#c43a3a')
    R(4, 8, 3, 3, '#2a1414'); R(9, 8, 3, 3, '#2a1414')
    R(4, 9, 3, 2, '#ffe86a'); R(9, 9, 3, 2, '#ffe86a'); R(5, 9, 1, 1, '#ffffff'); R(10, 9, 1, 1, '#ffffff')
    R(5, 7, 2, 1, '#a8322e'); R(9, 7, 2, 1, '#a8322e')
    R(4, 11, 8, 1, '#f8f4ec'); R(6, 12, 4, 1, '#c43a3a')
  }
}

/** Paint a character face decal (transparent background, 512×512). */
export function faceTexture(spec: FaceSpec, key: string): THREE.CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit
  const [c, ctx] = ctx2d()
  if (spec.pixel) {
    ctx.imageSmoothingEnabled = false
    drawPixelFace(ctx, spec.pixel)
  } else {
    drawExtras(ctx, spec)
    drawEye(ctx, -1, spec)
    drawEye(ctx, 1, spec)
    drawBrows(ctx, spec)
    drawMouth(ctx, spec)
  }
  const t = texFrom(c)
  cache.set(key, t)
  return t
}

/** Curved face patch hugging an ellipsoid head (rx, ry, rz). Returns geometry centred on the head. */
export function facePatchGeometry(rx: number, ry: number, rz: number, halfW = 0.98, halfH = 0.82, lift = 1.012): THREE.BufferGeometry {
  const NU = 12
  const NV = 10
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let iv = 0; iv <= NV; iv++) {
    const v = iv / NV // 0 = top of the face
    const e = (0.5 - v) * 2 * halfH
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU
      const a = (u - 0.5) * 2 * halfW
      pos.push(rx * Math.cos(e) * Math.sin(a) * lift, ry * Math.sin(e) * lift, rz * Math.cos(e) * Math.cos(a) * lift)
      uv.push(u, 1 - v)
    }
  }
  for (let iv = 0; iv < NV; iv++) {
    for (let iu = 0; iu < NU; iu++) {
      const a = iv * (NU + 1) + iu
      const b = a + 1
      const c = a + NU + 1
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Tiny helper for inline pattern / print canvases. */
export function printTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const k = `print:${key}`
  const hit = cache.get(k)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  draw(ctx, w, h)
  const t = texFrom(c)
  cache.set(k, t)
  return t
}

export { heart, star }
