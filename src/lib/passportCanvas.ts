// Renders the Christmas Passport to a high-resolution PNG (1680 × 1100) in the
// browser — no server, no external assets. The same PNG is shown in the modal
// preview and downloaded by the visitor, so what you see is what you share.
//
// Phase 1.1 redesign: open festive book, larger profile picture, the uploaded
// Santa-hat ornament logo (original image, colours and aspect ratio preserved),
// Base blue accents, cartoon Christmas illustrations, festive stamps and a small
// illustrated night scene. No machine-readable lines, no wallet address and no
// technical wallet note anywhere on the artwork.

import type { PassportIdentity } from '../data/passport'

export const PASSPORT_LOGO_SRC = '/assets/passport-logo.png'

const SANS = '"Nunito Sans Variable", "Nunito Sans", Arial, sans-serif'
const SERIF = '"Fraunces Variable", Georgia, "Times New Roman", serif'
const HAND = '"Caveat Variable", "Segoe Script", "Bradley Hand", cursive'

const BASE_BLUE = '#0052FF'
const BASE_BLUE_DARK = '#0a35b8'
const NAVY = '#14204a'
const CREAM_DARK = '#f6ead2'
const GOLD = '#f2c14e'
const GOLD_DEEP = '#c98f1e'
const RED = '#d62839'
const RED_DARK = '#a81c2c'
const GREEN = '#1f8a55'
const GREEN_DARK = '#0f5a37'

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image failed to load'))
    img.src = src
  })
}

function snowflake(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, lw = 2.4, alpha = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -r)
    ctx.moveTo(0, -r * 0.58)
    ctx.lineTo(r * 0.28, -r * 0.8)
    ctx.moveTo(0, -r * 0.58)
    ctx.lineTo(-r * 0.28, -r * 0.8)
    ctx.stroke()
  }
  ctx.restore()
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, color: string, rot = 0, stroke?: string, lw = 0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? outer : inner
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
  ctx.restore()
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const chars = [...text]
  const widths = chars.map((c) => ctx.measureText(c).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)
  let cx = x - total / 2
  const prev = ctx.textAlign
  ctx.textAlign = 'left'
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y)
    cx += widths[i] + spacing
  })
  ctx.textAlign = prev
}

/** Draws one line of text, shrinking the font until it fits inside `maxWidth`. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight: number | string,
  family: string,
  minSize = 14,
) {
  let s = size
  ctx.font = `${weight} ${s}px ${family}`
  while (s > minSize && ctx.measureText(text).width > maxWidth) {
    s -= 1
    ctx.font = `${weight} ${s}px ${family}`
  }
  ctx.fillText(text, x, y, maxWidth)
}

const grainTiles = new Map<string, HTMLCanvasElement>()

/** Seamless tileable paper / leather grain (fine speckles + short fibres). */
function makeGrainPattern(ctx: CanvasRenderingContext2D, key: string, size = 160, seed = 7): CanvasPattern | null {
  let tile = grainTiles.get(key)
  if (!tile) {
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const g = c.getContext('2d')
    if (!g) return null
    let s = seed
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < size * size * 0.45; i++) {
      const a = rnd()
      g.fillStyle = a < 0.5 ? `rgba(96,66,24,${(a * 0.11).toFixed(3)})` : `rgba(255,255,255,${((a - 0.5) * 0.2).toFixed(3)})`
      g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 1.2, 1 + rnd() * 1.2)
    }
    g.lineCap = 'round'
    for (let i = 0; i < 110; i++) {
      const x = rnd() * size
      const y = rnd() * size
      const len = 4 + rnd() * 12
      const ang = rnd() * Math.PI
      g.strokeStyle = rnd() < 0.5 ? `rgba(120,84,34,${(0.05 + rnd() * 0.05).toFixed(3)})` : `rgba(255,255,255,${(0.08 + rnd() * 0.1).toFixed(3)})`
      g.lineWidth = 0.7 + rnd() * 0.6
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
      g.stroke()
    }
    tile = c
    grainTiles.set(key, tile)
  }
  return ctx.createPattern(tile, 'repeat')
}

/** Bounding box of the non-white artwork inside the square logo image (its plain white margins are trimmed). */
function logoBounds(img: HTMLImageElement): { x: number; y: number; w: number; h: number } {
  const w = img.naturalWidth || img.width || 400
  const h = img.naturalHeight || img.height || 400
  try {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return { x: 0, y: 0, w, h }
    g.drawImage(img, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data
    let x0 = w
    let y0 = h
    let x1 = -1
    let y1 = -1
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const i = (yy * w + xx) * 4
        if (d[i + 3] > 24 && (d[i] < 244 || d[i + 1] < 244 || d[i + 2] < 244)) {
          if (xx < x0) x0 = xx
          if (xx > x1) x1 = xx
          if (yy < y0) y0 = yy
          if (yy > y1) y1 = yy
        }
      }
    }
    if (x1 < x0 || y1 < y0) return { x: 0, y: 0, w, h }
    const pad = 2
    const bx = Math.max(0, x0 - pad)
    const by = Math.max(0, y0 - pad)
    const bw = Math.min(w, x1 + pad + 1) - bx
    const bh = Math.min(h, y1 + pad + 1) - by
    return { x: bx, y: by, w: bw, h: bh }
  } catch {
    return { x: 0, y: 0, w, h }
  }
}

/** Curvature shading where a page dips into the central gutter, clipped to the page shape. */
function foldShading(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, side: 'left' | 'right') {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  ctx.clip()
  const span = 92
  const gx0 = side === 'right' ? x + w - span : x
  const g =
    side === 'right'
      ? ctx.createLinearGradient(x + w - span, 0, x + w, 0)
      : ctx.createLinearGradient(x, 0, x + span, 0)
  if (side === 'right') {
    g.addColorStop(0, 'rgba(14,22,56,0)')
    g.addColorStop(0.7, 'rgba(14,22,56,0.07)')
    g.addColorStop(0.92, 'rgba(14,22,56,0.2)')
    g.addColorStop(1, 'rgba(8,14,40,0.4)')
  } else {
    g.addColorStop(0, 'rgba(8,14,40,0.4)')
    g.addColorStop(0.08, 'rgba(8,14,40,0.4)')
    g.addColorStop(0.3, 'rgba(14,22,56,0.2)')
    g.addColorStop(1, 'rgba(14,22,56,0)')
  }
  ctx.fillStyle = g
  ctx.fillRect(gx0, y, span, h)
  // soft highlight of the paper curving up beside the shadow
  const hl =
    side === 'right'
      ? ctx.createLinearGradient(x + w - 30, 0, x + w, 0)
      : ctx.createLinearGradient(x, 0, x + 30, 0)
  if (side === 'right') {
    hl.addColorStop(0, 'rgba(255,255,255,0)')
    hl.addColorStop(0.5, 'rgba(255,255,255,0.26)')
    hl.addColorStop(1, 'rgba(255,255,255,0.03)')
  } else {
    hl.addColorStop(0, 'rgba(255,255,255,0.03)')
    hl.addColorStop(0.5, 'rgba(255,255,255,0.26)')
    hl.addColorStop(1, 'rgba(255,255,255,0)')
  }
  ctx.fillStyle = hl
  ctx.fillRect(side === 'right' ? x + w - 30 : x, y, 30, h)
  ctx.restore()
}

/** Cartoon Christmas tree with a star, snow dusting and coloured lights. */
function cartoonTree(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, withFace = false) {
  const w = h * 0.62
  ctx.save()
  ctx.translate(x, baseY)
  // trunk
  ctx.fillStyle = '#6b4226'
  rr(ctx, -w * 0.07, -h * 0.12, w * 0.14, h * 0.14, 4)
  ctx.fill()
  // three tiers
  const tiers = [
    { y: -h * 0.1, w: w * 0.5, t: h * 0.42, c: '#1f7a4c' },
    { y: -h * 0.34, w: w * 0.4, t: h * 0.38, c: '#238a56' },
    { y: -h * 0.56, w: w * 0.29, t: h * 0.4, c: '#2a9a60' },
  ]
  for (const t of tiers) {
    ctx.fillStyle = t.c
    ctx.beginPath()
    ctx.moveTo(0, t.y - t.t)
    ctx.quadraticCurveTo(-t.w * 0.5, t.y - t.t * 0.35, -t.w, t.y)
    ctx.quadraticCurveTo(-t.w * 0.4, t.y + t.t * 0.1, 0, t.y + t.t * 0.08)
    ctx.quadraticCurveTo(t.w * 0.4, t.y + t.t * 0.1, t.w, t.y)
    ctx.quadraticCurveTo(t.w * 0.5, t.y - t.t * 0.35, 0, t.y - t.t)
    ctx.closePath()
    ctx.fill()
    // snow cap on the shoulder
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.beginPath()
    ctx.ellipse(-t.w * 0.42, t.y - t.t * 0.18, t.w * 0.34, t.t * 0.12, -0.35, 0, Math.PI * 2)
    ctx.fill()
  }
  // garland
  ctx.strokeStyle = GOLD
  ctx.lineWidth = Math.max(2, h * 0.016)
  ctx.beginPath()
  ctx.moveTo(-w * 0.4, -h * 0.42)
  ctx.quadraticCurveTo(0, -h * 0.32, w * 0.4, -h * 0.42)
  ctx.stroke()
  // lights
  const bulbs: Array<[number, number, string]> = [
    [-0.28, -0.2, RED], [0.0, -0.16, GOLD], [0.26, -0.22, '#4fa3ff'], [-0.2, -0.44, '#ffd166'], [0.18, -0.46, RED],
    [0.0, -0.62, '#8fe3c8'], [-0.12, -0.72, '#ff9a4a'], [0.12, -0.74, GOLD], [-0.26, -0.34, '#ff8fb0'], [0.3, -0.34, '#8fe3c8'],
  ]
  for (const [bx, by, c] of bulbs) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(bx * w, by * h, Math.max(2.2, h * 0.022), 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath()
    ctx.arc(bx * w - h * 0.007, by * h - h * 0.007, Math.max(0.8, h * 0.008), 0, Math.PI * 2)
    ctx.fill()
  }
  // topper
  const glow = ctx.createRadialGradient(0, -h * 0.985, 0, 0, -h * 0.985, h * 0.16)
  glow.addColorStop(0, 'rgba(255,225,140,0.85)')
  glow.addColorStop(1, 'rgba(255,225,140,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, -h * 0.985, h * 0.16, 0, Math.PI * 2)
  ctx.fill()
  star(ctx, 0, -h * 0.985, h * 0.085, h * 0.038, '#ffd24a', 0, '#fff3c4', Math.max(1.5, h * 0.01))
  if (withFace) {
    ctx.fillStyle = '#1a1a22'
    ctx.beginPath()
    ctx.arc(-w * 0.07, -h * 0.17, h * 0.016, 0, Math.PI * 2)
    ctx.arc(w * 0.07, -h * 0.17, h * 0.016, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#1a1a22'
    ctx.lineWidth = Math.max(1.5, h * 0.012)
    ctx.beginPath()
    ctx.arc(0, -h * 0.16, h * 0.035, 0.2, Math.PI - 0.2)
    ctx.stroke()
  }
  ctx.restore()
}

/** Tiny cozy cottage with a glowing window and snowy roof. */
function cartoonCottage(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number, wall: string, roof: string, flip = 1) {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(flip * s, s)
  ctx.fillStyle = wall
  rr(ctx, -34, -46, 68, 46, 5)
  ctx.fill()
  // roof
  ctx.fillStyle = roof
  ctx.beginPath()
  ctx.moveTo(-46, -44)
  ctx.lineTo(0, -88)
  ctx.lineTo(46, -44)
  ctx.closePath()
  ctx.fill()
  // snow blanket on roof
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(-48, -46)
  ctx.quadraticCurveTo(-26, -74, 0, -92)
  ctx.quadraticCurveTo(26, -74, 48, -46)
  ctx.quadraticCurveTo(30, -40, 16, -50)
  ctx.quadraticCurveTo(0, -40, -16, -50)
  ctx.quadraticCurveTo(-32, -40, -48, -46)
  ctx.closePath()
  ctx.fill()
  // chimney + smoke
  ctx.fillStyle = roof
  ctx.fillRect(20, -84, 11, 20)
  ctx.fillStyle = '#ffffff'
  rr(ctx, 18, -88, 15, 6, 3)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  for (const [sx, sy, sr] of [[28, -98, 5], [34, -108, 6.5], [42, -120, 8]] as Array<[number, number, number]>) {
    ctx.beginPath()
    ctx.arc(sx, sy, sr, 0, Math.PI * 2)
    ctx.fill()
  }
  // warm windows
  for (const wx of [-18, 8]) {
    const wg = ctx.createRadialGradient(wx + 5, -27, 1, wx + 5, -27, 22)
    wg.addColorStop(0, 'rgba(255,200,90,0.85)')
    wg.addColorStop(1, 'rgba(255,200,90,0)')
    ctx.fillStyle = wg
    ctx.fillRect(wx - 16, -48, 44, 44)
    ctx.fillStyle = '#ffd36e'
    rr(ctx, wx, -34, 12, 13, 2)
    ctx.fill()
    ctx.strokeStyle = '#8a5a2a'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(wx + 6, -34)
    ctx.lineTo(wx + 6, -21)
    ctx.moveTo(wx, -27.5)
    ctx.lineTo(wx + 12, -27.5)
    ctx.stroke()
  }
  // door
  ctx.fillStyle = '#8a4a22'
  rr(ctx, -8, -26, 15, 26, 4)
  ctx.fill()
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.arc(3, -12, 1.6, 0, Math.PI * 2)
  ctx.fill()
  // wreath
  ctx.strokeStyle = GREEN
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(-0.5, -36, 5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.arc(-0.5, -31, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Small snowman with hat and scarf. */
function cartoonSnowman(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number) {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(s, s)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#c9d6ee'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, -22, 22, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -54, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // hat
  ctx.fillStyle = '#1f2f6a'
  rr(ctx, -13, -80, 26, 18, 3)
  ctx.fill()
  rr(ctx, -20, -64, 40, 6, 3)
  ctx.fill()
  ctx.fillStyle = GOLD
  rr(ctx, -13, -68, 26, 4, 2)
  ctx.fill()
  // scarf
  ctx.fillStyle = RED
  rr(ctx, -14, -44, 28, 7, 3)
  ctx.fill()
  rr(ctx, 6, -40, 7, 18, 3)
  ctx.fill()
  // face + buttons
  ctx.fillStyle = '#1a1a22'
  ctx.beginPath()
  ctx.arc(-5, -57, 2, 0, Math.PI * 2)
  ctx.arc(5, -57, 2, 0, Math.PI * 2)
  ctx.arc(0, -24, 2, 0, Math.PI * 2)
  ctx.arc(0, -14, 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ff8c1a'
  ctx.beginPath()
  ctx.moveTo(0, -55)
  ctx.lineTo(9, -52)
  ctx.lineTo(0, -50)
  ctx.closePath()
  ctx.fill()
  // twig arms
  ctx.strokeStyle = '#6b4226'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-20, -28)
  ctx.lineTo(-36, -40)
  ctx.moveTo(-30, -36)
  ctx.lineTo(-36, -30)
  ctx.moveTo(20, -28)
  ctx.lineTo(36, -40)
  ctx.moveTo(30, -36)
  ctx.lineTo(36, -30)
  ctx.stroke()
  ctx.restore()
}

/**
 * Cartoon Santa sleigh pulled by two reindeer flying across the sky, travelling to the right:
 * the reindeer are in front of the sleigh (to its right), all facing the direction of travel,
 * and golden reins + red harness collars with bells link each reindeer back to Santa's hand.
 */
function cartoonSleigh(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, withTrail = true) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)

  // dashed trail left behind the sleigh (fades out toward the tail)
  if (withTrail) {
    const tg = ctx.createLinearGradient(-152, 0, -50, 0)
    tg.addColorStop(0, 'rgba(255,236,190,0)')
    tg.addColorStop(1, 'rgba(255,236,190,0.62)')
    ctx.strokeStyle = tg
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.setLineDash([4, 10])
    ctx.beginPath()
    ctx.moveTo(-152, 10)
    ctx.quadraticCurveTo(-110, -6, -56, 4)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // Reins are stroked first so the reindeer bodies naturally overlap them like a real team;
  // the visible front part (from Santa's hand to the sleigh's nose) is re-stroked on top below.
  const traceReins = () => {
    ctx.strokeStyle = '#e8c88a'
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(26, -17.5)
    ctx.quadraticCurveTo(52, -8.5, 75.6, -4.1)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(26, -18.2)
    ctx.quadraticCurveTo(62, -5.5, 111.9, -11.2)
    ctx.stroke()
  }
  traceReins()

  // Reindeer (two), ahead of the sleigh and flying to the right
  const reindeer = (rx: number, ry: number, rs: number) => {
    ctx.save()
    ctx.translate(rx, ry)
    ctx.scale(rs, rs)
    // body + neck/head
    ctx.fillStyle = '#7a4a26'
    ctx.beginPath()
    ctx.ellipse(0, 0, 15, 7, -0.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(13, -7, 6, 5, 0.2, 0, Math.PI * 2)
    ctx.fill()
    // lighter belly
    ctx.fillStyle = '#9a6436'
    ctx.beginPath()
    ctx.ellipse(3, 4.2, 7, 2.4, -0.15, 0, Math.PI * 2)
    ctx.fill()
    // antlers + legs stretched in flight
    ctx.strokeStyle = '#6b3f1e'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(12, -12)
    ctx.lineTo(8, -24)
    ctx.moveTo(10, -19)
    ctx.lineTo(3, -22)
    ctx.moveTo(15, -12)
    ctx.lineTo(16, -25)
    ctx.moveTo(16, -20)
    ctx.lineTo(22, -23)
    ctx.moveTo(-10, 5)
    ctx.lineTo(-18, 16)
    ctx.moveTo(8, 5)
    ctx.lineTo(16, 15)
    ctx.stroke()
    // harness: red collar + girth strap, golden bell on the chest (where the rein ties on)
    ctx.strokeStyle = '#c8202f'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(6.2, -11.4)
    ctx.quadraticCurveTo(11.6, -3.6, 5.8, 5.6)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-5, -6.7)
    ctx.quadraticCurveTo(-2.2, 0, -5.2, 6.9)
    ctx.stroke()
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.arc(8.6, 0.9, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#b9821a'
    ctx.beginPath()
    ctx.arc(8.6, 1.8, 0.8, 0, Math.PI * 2)
    ctx.fill()
    // eye + red nose
    ctx.fillStyle = '#1a1410'
    ctx.beginPath()
    ctx.arc(15.4, -8.6, 1.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ff4a3d'
    ctx.beginPath()
    ctx.arc(19, -6, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  reindeer(67, -5, 1)
  reindeer(104, -12, 0.92)

  // sleigh (original artwork, facing right)
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.moveTo(-48, -10)
  ctx.quadraticCurveTo(-44, 14, -22, 14)
  ctx.lineTo(10, 14)
  ctx.quadraticCurveTo(28, 12, 34, -14)
  ctx.lineTo(24, -14)
  ctx.quadraticCurveTo(20, 4, 8, 5)
  ctx.lineTo(-22, 5)
  ctx.quadraticCurveTo(-36, 4, -38, -10)
  ctx.closePath()
  ctx.fill()
  // gold trim along the sleigh's top edge
  ctx.strokeStyle = 'rgba(255,214,110,0.85)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-36, -9)
  ctx.quadraticCurveTo(-26, 2, -8, 2)
  ctx.stroke()
  // runner + curl
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-46, 20)
  ctx.lineTo(26, 20)
  ctx.quadraticCurveTo(40, 20, 40, 8)
  ctx.stroke()
  // gifts
  ctx.fillStyle = '#2f6bff'
  ctx.fillRect(-26, -12, 12, 12)
  ctx.fillStyle = '#ffd166'
  ctx.fillRect(-22, -12, 3, 12)
  ctx.fillStyle = '#2a9d8f'
  ctx.fillRect(-12, -16, 11, 16)
  ctx.fillStyle = '#ffd166'
  ctx.fillRect(-8, -16, 3, 16)
  // santa (same appearance as before; his arm now reaches forward to hold the reins)
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.arc(8, -12, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffe2c8'
  ctx.beginPath()
  ctx.arc(10, -14, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(11, -10, 5, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.moveTo(2, -19)
  ctx.lineTo(16, -22)
  ctx.lineTo(15, -14)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(17, -22, 2.6, 0, Math.PI * 2)
  ctx.fill()
  // arm reaching forward (red sleeve + mitten) toward the reins
  ctx.strokeStyle = RED
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(11, -13)
  ctx.lineTo(22, -17)
  ctx.stroke()
  ctx.fillStyle = '#ffe2c8'
  ctx.beginPath()
  ctx.arc(24, -17.5, 2.8, 0, Math.PI * 2)
  ctx.fill()

  // front part of the reins from Santa's mitten up to where the team overlaps them
  ctx.save()
  ctx.beginPath()
  ctx.rect(26, -40, 30, 50)
  ctx.clip()
  traceReins()
  ctx.restore()
  ctx.restore()
}

/** The small illustrated Christmas scene printed on the right page. */
function drawWinterScene(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  rr(ctx, x, y, w, h, 28)
  ctx.clip()
  // night sky
  const sky = ctx.createLinearGradient(0, y, 0, y + h)
  sky.addColorStop(0, '#0b1a4e')
  sky.addColorStop(0.55, '#1c3488')
  sky.addColorStop(1, '#3a56b8')
  ctx.fillStyle = sky
  ctx.fillRect(x, y, w, h)
  // aurora ribbons
  const aurora = (yOff: number, color: string, amp: number) => {
    const g = ctx.createLinearGradient(x, y + yOff - amp, x, y + yOff + amp)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.5, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(x, y + yOff)
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      ctx.lineTo(x + t * w, y + yOff + Math.sin(t * 7 + yOff) * amp * 0.55)
    }
    for (let i = 12; i >= 0; i--) {
      const t = i / 12
      ctx.lineTo(x + t * w, y + yOff + amp * 0.9 + Math.sin(t * 5 + yOff * 1.7) * amp * 0.35)
    }
    ctx.closePath()
    ctx.fill()
  }
  aurora(h * 0.16, 'rgba(80,230,190,0.30)', h * 0.16)
  aurora(h * 0.3, 'rgba(90,150,255,0.26)', h * 0.14)
  // moon (kept clear of the sleigh team and of the corner postage label)
  const mx = x + w * 0.835
  const my = y + h * 0.2
  const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 84)
  mg.addColorStop(0, 'rgba(255,244,210,0.75)')
  mg.addColorStop(1, 'rgba(255,244,210,0)')
  ctx.fillStyle = mg
  ctx.beginPath()
  ctx.arc(mx, my, 84, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff4d2'
  ctx.beginPath()
  ctx.arc(mx, my, 28, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(220,205,170,0.55)'
  ctx.beginPath()
  ctx.arc(mx - 8.4, my - 5.6, 5.6, 0, Math.PI * 2)
  ctx.arc(mx + 9.4, my + 7.4, 4.2, 0, Math.PI * 2)
  ctx.arc(mx + 1.8, my - 11.2, 2.8, 0, Math.PI * 2)
  ctx.fill()
  // stars
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 46; i++) {
    const sx = x + rnd() * w
    const sy = y + rnd() * h * 0.6
    const sr = 0.8 + rnd() * 1.8
    ctx.fillStyle = `rgba(255,250,235,${0.4 + rnd() * 0.55})`
    ctx.beginPath()
    ctx.arc(sx, sy, sr, 0, Math.PI * 2)
    ctx.fill()
  }
  // distant hills
  ctx.fillStyle = '#2a3f94'
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.7)
  ctx.quadraticCurveTo(x + w * 0.2, y + h * 0.52, x + w * 0.42, y + h * 0.68)
  ctx.quadraticCurveTo(x + w * 0.62, y + h * 0.5, x + w * 0.8, y + h * 0.66)
  ctx.quadraticCurveTo(x + w * 0.92, y + h * 0.58, x + w, y + h * 0.66)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.closePath()
  ctx.fill()
  // snow ground (rolling)
  const snow = ctx.createLinearGradient(0, y + h * 0.66, 0, y + h)
  snow.addColorStop(0, '#eef4ff')
  snow.addColorStop(1, '#c4d4f4')
  ctx.fillStyle = snow
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.78)
  ctx.quadraticCurveTo(x + w * 0.25, y + h * 0.68, x + w * 0.5, y + h * 0.78)
  ctx.quadraticCurveTo(x + w * 0.75, y + h * 0.86, x + w, y + h * 0.74)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.closePath()
  ctx.fill()
  // Santa's sleigh and reindeer flying across the open sky, to the right of the big tree's star
  cartoonSleigh(ctx, x + w * 0.575, y + h * 0.19, 1.06)
  // big tree
  const treeGlow = ctx.createRadialGradient(x + w * 0.28, y + h * 0.55, 10, x + w * 0.28, y + h * 0.55, 180)
  treeGlow.addColorStop(0, 'rgba(255,200,110,0.45)')
  treeGlow.addColorStop(1, 'rgba(255,200,110,0)')
  ctx.fillStyle = treeGlow
  ctx.fillRect(x, y + h * 0.2, w, h * 0.8)
  cartoonTree(ctx, x + w * 0.28, y + h * 0.86, h * 0.68, true)
  cartoonTree(ctx, x + w * 0.47, y + h * 0.82, h * 0.36)
  cartoonTree(ctx, x + w * 0.09, y + h * 0.83, h * 0.3)
  // cottages
  cartoonCottage(ctx, x + w * 0.68, y + h * 0.86, 1.15, '#f4ead6', RED, 1)
  cartoonCottage(ctx, x + w * 0.9, y + h * 0.83, 0.85, '#e7f0e4', '#2a7a50', -1)
  // snowman + tiny friends
  cartoonSnowman(ctx, x + w * 0.565, y + h * 0.94, 0.72)
  const folk: Array<[number, number, string, string]> = [
    [0.36, 0.935, RED, '#ffe2c8'],
    [0.405, 0.94, '#2f6bff', '#ffe2c8'],
    [0.2, 0.94, '#7b4fd6', '#ffe2c8'],
    [0.6, 0.95, '#f2a03a', '#ffe2c8'],
  ]
  for (const [fx, fy, coat, face] of folk) {
    const px = x + w * fx
    const py = y + h * fy
    ctx.fillStyle = coat
    rr(ctx, px - 8, py - 20, 16, 22, 7)
    ctx.fill()
    ctx.fillStyle = face
    ctx.beginPath()
    ctx.arc(px, py - 26, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = RED
    rr(ctx, px - 8, py - 35, 16, 8, 4)
    ctx.fill()
  }
  // falling snow
  for (let i = 0; i < 60; i++) {
    const sx = x + rnd() * w
    const sy = y + rnd() * h
    ctx.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.5})`
    ctx.beginPath()
    ctx.arc(sx, sy, 1 + rnd() * 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  // soft night vignette inside the frame for depth
  const vg = ctx.createRadialGradient(x + w / 2, y + h * 0.45, h * 0.22, x + w / 2, y + h * 0.5, w * 0.6)
  vg.addColorStop(0, 'rgba(2,8,30,0)')
  vg.addColorStop(1, 'rgba(2,8,30,0.32)')
  ctx.fillStyle = vg
  ctx.fillRect(x, y, w, h)
  ctx.restore()
  // postcard frame
  ctx.save()
  ctx.strokeStyle = '#fffaf0'
  ctx.lineWidth = 12
  rr(ctx, x + 6, y + 6, w - 12, h - 12, 24)
  ctx.stroke()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 4
  rr(ctx, x + 14, y + 14, w - 28, h - 28, 18)
  ctx.stroke()
  ctx.restore()
  // little postage corner label
  ctx.save()
  ctx.translate(x + w - 46, y + 44)
  ctx.rotate(0.12)
  ctx.fillStyle = 'rgba(4,10,36,0.3)'
  rr(ctx, -27, -27, 60, 60, 9)
  ctx.fill()
  ctx.fillStyle = '#fffaf0'
  rr(ctx, -30, -30, 60, 60, 8)
  ctx.fill()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 1.6
  rr(ctx, -25, -25, 50, 50, 5)
  ctx.stroke()
  cartoonTree(ctx, 0, 22, 42)
  ctx.restore()
}

function circularPostmark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, lines: string[], rot: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.strokeStyle = color
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, r - 11, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([3, 6])
  ctx.beginPath()
  ctx.arc(0, 0, r - 20, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  star(ctx, 0, -r * 0.56, r * 0.13, r * 0.055, color)
  star(ctx, 0, r * 0.56, r * 0.13, r * 0.055, color)
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const size = lines.length >= 3 ? Math.round(r * 0.24) : Math.round(r * 0.27)
  lines.forEach((l, i) => {
    ctx.font = `900 ${i === 0 ? size + 4 : size}px ${SANS}`
    const y = (i - (lines.length - 1) / 2) * (size * 1.04)
    ctx.fillText(l, 0, y)
  })
  ctx.restore()
}

/** Perforated-edge bites in the paper colour around a stamp rectangle. */
function perforate(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = CREAM_DARK
  const step = 15
  for (let px = -w + 8; px <= w - 8; px += step) {
    for (const py of [-h, h]) {
      ctx.beginPath()
      ctx.arc(px, py, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  for (let py = -h + 8; py <= h - 8; py += step) {
    for (const px of [-w, w]) {
      ctx.beginPath()
      ctx.arc(px, py, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function holly(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(s, s)
  ctx.fillStyle = GREEN
  for (const [a, l] of [[-0.55, 1], [0.55, 1], [0, 1.1]] as Array<[number, number]>) {
    ctx.save()
    ctx.rotate(a)
    ctx.beginPath()
    ctx.ellipse(0, -22 * l, 9, 22 * l, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = GREEN_DARK
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, -4)
    ctx.lineTo(0, -40 * l)
    ctx.stroke()
    ctx.restore()
  }
  ctx.fillStyle = RED
  for (const [bx, by] of [[-8, 2], [8, 2], [0, 10]] as Array<[number, number]>) {
    ctx.beginPath()
    ctx.arc(bx, by, 6.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.beginPath()
    ctx.arc(bx - 2, by - 2, 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = RED
  }
  ctx.restore()
}

function stringLights(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, sag: number, count: number) {
  ctx.save()
  ctx.strokeStyle = 'rgba(74,49,34,0.8)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y)
  ctx.stroke()
  const colors = [RED, GOLD, '#2f8cff', GREEN, '#ff8fb0', '#ff9a4a']
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const bx = x0 + (x1 - x0) * t
    const by = y + sag * 2 * (2 * t * (1 - t))
    const c = colors[i % colors.length]
    const cg = ctx.createRadialGradient(bx, by + 10, 1, bx, by + 10, 26)
    cg.addColorStop(0, c)
    cg.addColorStop(0.25, c)
    cg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = cg
    ctx.globalAlpha = 0.5
    ctx.beginPath()
    ctx.arc(bx, by + 10, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(bx, by + 11, 8, 11, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath()
    ctx.ellipse(bx - 2.5, by + 7, 2.4, 3.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3a2a1a'
    rr(ctx, bx - 5, by, 10, 5, 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawPaper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, seed: number) {
  // warm ivory stock
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, '#fffcf4')
  g.addColorStop(0.55, '#fdf6e8')
  g.addColorStop(1, '#f8eedb')
  ctx.fillStyle = g
  rr(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.save()
  rr(ctx, x, y, w, h, r)
  ctx.clip()
  // fine guilloche security waves (gold + blue hairlines)
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(201,143,30,0.06)'
  for (let i = -1; i < 26; i++) {
    const yy = y + i * 42
    ctx.beginPath()
    for (let px = 0; px <= w; px += 12) {
      const py = yy + Math.sin((px / w) * Math.PI * 6 + i * 0.9) * 7
      if (px === 0) ctx.moveTo(x + px, py)
      else ctx.lineTo(x + px, py)
    }
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(0,82,255,0.03)'
  for (let i = -1; i < 20; i++) {
    const xx = x + i * 46
    ctx.beginPath()
    for (let py = 0; py <= h; py += 14) {
      const px = xx + Math.sin((py / h) * Math.PI * 5 + i * 1.3) * 6
      if (py === 0) ctx.moveTo(px, y + py)
      else ctx.lineTo(px, y + py)
    }
    ctx.stroke()
  }
  // faint snow dots
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(0,82,255,${0.03 + rnd() * 0.05})`
    ctx.beginPath()
    ctx.arc(x + rnd() * w, y + rnd() * h, 2 + rnd() * 5, 0, Math.PI * 2)
    ctx.fill()
  }
  // premium paper grain (fibres + speckles)
  const grain = makeGrainPattern(ctx, 'paper-grain-v1')
  if (grain) {
    ctx.fillStyle = grain
    ctx.fillRect(x, y, w, h)
  }
  // soft edge shading
  const vt = ctx.createLinearGradient(0, y, 0, y + 26)
  vt.addColorStop(0, 'rgba(120,86,36,0.1)')
  vt.addColorStop(1, 'rgba(120,86,36,0)')
  ctx.fillStyle = vt
  ctx.fillRect(x, y, w, 26)
  const vb = ctx.createLinearGradient(0, y + h - 26, 0, y + h)
  vb.addColorStop(0, 'rgba(120,86,36,0)')
  vb.addColorStop(1, 'rgba(120,86,36,0.12)')
  ctx.fillStyle = vb
  ctx.fillRect(x, y + h - 26, w, 26)
  // delicate inner gold hairline frame
  ctx.strokeStyle = 'rgba(201,143,30,0.24)'
  ctx.lineWidth = 2
  rr(ctx, x + 15, y + 15, w - 30, h - 30, Math.max(8, r - 12))
  ctx.stroke()
  ctx.restore()
}

export async function renderPassportPng(identity: PassportIdentity): Promise<string> {
  const W = 1680
  const H = 1100
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      /* fonts optional */
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  ctx.textBaseline = 'alphabetic'

  // ── Cover (deep midnight blue leather + gold double rule) ──────────────────
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#11296f')
  bg.addColorStop(0.5, '#0a1a4a')
  bg.addColorStop(1, '#071232')
  ctx.fillStyle = bg
  rr(ctx, 0, 0, W, H, 46)
  ctx.fill()
  ctx.save()
  rr(ctx, 0, 0, W, H, 46)
  ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  for (let i = 0; i < 160; i++) {
    const sx = (i * 977) % W
    const sy = (i * 613) % H
    ctx.beginPath()
    ctx.arc(sx, sy, (i % 5) * 0.6 + 0.8, 0, Math.PI * 2)
    ctx.fill()
  }
  // leather grain + vignette
  const coverGrain = makeGrainPattern(ctx, 'cover-grain-v1')
  if (coverGrain) {
    ctx.globalAlpha = 0.42
    ctx.fillStyle = coverGrain
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 1
  }
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(0,0,0,0.32)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
  const goldFrame = ctx.createLinearGradient(0, 0, 0, H)
  goldFrame.addColorStop(0, '#ffe9ad')
  goldFrame.addColorStop(0.45, GOLD)
  goldFrame.addColorStop(1, '#b9821a')
  ctx.strokeStyle = goldFrame
  ctx.lineWidth = 7
  rr(ctx, 18, 18, W - 36, H - 36, 38)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,227,163,0.4)'
  ctx.lineWidth = 2
  rr(ctx, 30, 30, W - 60, H - 60, 30)
  ctx.stroke()
  for (const [fx, fy] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]] as Array<[number, number]>) {
    snowflake(ctx, fx, fy, 9, GOLD, 2, 0.85)
  }

  const pageY = 52
  const pageH = H - 104
  const leftX = 52
  const pageW = 770
  const rightX = W - 52 - pageW
  const gapX = leftX + pageW
  const gapW = rightX - gapX
  const midX = gapX + gapW / 2

  // central book fold: deep gutter shadow behind & between the pages
  const gutter = ctx.createLinearGradient(gapX - 44, 0, rightX + 44, 0)
  gutter.addColorStop(0, 'rgba(0,0,0,0)')
  gutter.addColorStop(0.36, 'rgba(3,8,24,0.34)')
  gutter.addColorStop(0.5, 'rgba(2,6,18,0.72)')
  gutter.addColorStop(0.64, 'rgba(3,8,24,0.34)')
  gutter.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gutter
  ctx.fillRect(gapX - 44, pageY - 6, gapW + 88, pageH + 12)
  // soft drop shadow under the page block onto the cover
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 26
  ctx.shadowOffsetY = 8
  ctx.fillStyle = '#0b1a40'
  rr(ctx, leftX + 2, pageY + 2, pageW + gapW + 4, pageH, 26)
  ctx.fill()
  ctx.restore()

  // paper pages (with subtle premium paper texture)
  drawPaper(ctx, leftX, pageY, pageW, pageH, 26, 5)
  drawPaper(ctx, rightX, pageY, pageW, pageH, 26, 97)

  // load the uploaded passport logo once; measure its artwork so the plain white margins are trimmed
  let logoImg: HTMLImageElement | null = null
  try {
    logoImg = await loadImage(PASSPORT_LOGO_SRC)
  } catch {
    logoImg = null
  }
  const logoBox = logoImg ? logoBounds(logoImg) : null
  /** Draws the uploaded logo centred in a rounded white box — original colours & aspect ratio, never stretched. */
  const drawLogo = (x: number, y: number, size: number, radius: number) => {
    ctx.save()
    rr(ctx, x, y, size, size, radius)
    ctx.clip()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y, size, size)
    if (logoImg && logoBox) {
      const s = Math.min(size / logoBox.w, size / logoBox.h)
      const dw = logoBox.w * s
      const dh = logoBox.h * s
      ctx.drawImage(logoImg, logoBox.x, logoBox.y, logoBox.w, logoBox.h, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh)
    } else {
      // fallback: plain blue square (never a broken image)
      const pad = size * 0.16
      ctx.fillStyle = '#0052FF'
      rr(ctx, x + pad, y + pad, size - pad * 2, size - pad * 2, Math.max(4, radius * 0.6))
      ctx.fill()
    }
    ctx.restore()
  }

  // ── LEFT PAGE — identity ───────────────────────────────────────────────────
  const LX = leftX
  const LY = pageY
  const LW = pageW
  ctx.save()
  rr(ctx, LX, LY, LW, pageH, 26)
  ctx.clip()

  // header band in Base blue
  const band = ctx.createLinearGradient(LX + 30, LY + 30, LX + LW - 30, LY + 200)
  band.addColorStop(0, '#0052FF')
  band.addColorStop(1, BASE_BLUE_DARK)
  ctx.fillStyle = band
  rr(ctx, LX + 30, LY + 30, LW - 60, 176, 30)
  ctx.fill()
  const bandHi = ctx.createLinearGradient(0, LY + 30, 0, LY + 100)
  bandHi.addColorStop(0, 'rgba(255,255,255,0.16)')
  bandHi.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.save()
  rr(ctx, LX + 30, LY + 30, LW - 60, 176, 30)
  ctx.clip()
  ctx.fillStyle = bandHi
  ctx.fillRect(LX + 30, LY + 30, LW - 60, 72)
  ctx.restore()
  // subtle snowflakes in the band
  snowflake(ctx, LX + 92, LY + 154, 22, '#ffffff', 3, 0.3)
  snowflake(ctx, LX + 430, LY + 168, 26, '#ffffff', 3, 0.2)
  snowflake(ctx, LX + 300, LY + 56, 12, '#ffe9a8', 2.4, 0.9)
  ctx.fillStyle = '#ffe9a8'
  ctx.font = `800 20px ${SANS}`
  ctx.textAlign = 'left'
  spaced(ctx, 'CHRISTMAS 2026 EDITION', LX + 210, LY + 82, 3.2)
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 64px ${SERIF}`
  ctx.textAlign = 'left'
  ctx.fillText('Christmas', LX + 64, LY + 140, 420)
  ctx.fillText('Passport', LX + 64, LY + 190, 340)
  // little gold star after the title
  star(ctx, LX + 360, LY + 168, 15, 6.5, GOLD)

  // logo plaque: the uploaded Santa-hat ornament logo on a white enamel badge with a gold rim
  const plateS = 176
  const plateX = LX + LW - 30 - 24 - plateS
  const plateY = LY + 30
  ctx.save()
  ctx.shadowColor = 'rgba(3,10,40,0.42)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  ctx.fillStyle = '#ffffff'
  rr(ctx, plateX, plateY, plateS, plateS, 34)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(242,193,78,0.95)'
  ctx.lineWidth = 2.5
  rr(ctx, plateX + 1.5, plateY + 1.5, plateS - 3, plateS - 3, 33)
  ctx.stroke()
  drawLogo(plateX + 7, plateY + 7, plateS - 14, 28)
  ctx.fillStyle = BASE_BLUE
  ctx.font = `800 17px ${SANS}`
  ctx.textAlign = 'center'
  spaced(ctx, 'BUILT ON BASE', plateX + plateS / 2, LY + 240, 2.4)

  // identity block: big round profile picture
  const photoCx = LX + 212
  const photoCy = LY + 424
  const photoR = 132
  const pg = ctx.createRadialGradient(photoCx, photoCy, photoR * 0.6, photoCx, photoCy, photoR * 1.5)
  pg.addColorStop(0, 'rgba(0,82,255,0.16)')
  pg.addColorStop(1, 'rgba(0,82,255,0)')
  ctx.fillStyle = pg
  ctx.beginPath()
  ctx.arc(photoCx, photoCy, photoR * 1.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.shadowColor = 'rgba(20,32,74,0.3)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 10
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(photoCx, photoCy, photoR + 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const ring = ctx.createLinearGradient(photoCx - photoR, photoCy - photoR, photoCx + photoR, photoCy + photoR)
  ring.addColorStop(0, '#ffe08a')
  ring.addColorStop(0.5, GOLD)
  ring.addColorStop(1, GOLD_DEEP)
  ctx.strokeStyle = ring
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.arc(photoCx, photoCy, photoR + 9, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(photoCx, photoCy, photoR + 2, 0, Math.PI * 2)
  ctx.fill()
  // profile picture (cover-fit inside circle)
  ctx.save()
  ctx.beginPath()
  ctx.arc(photoCx, photoCy, photoR, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = '#dfe7ff'
  ctx.fillRect(photoCx - photoR, photoCy - photoR, photoR * 2, photoR * 2)
  let avatarDrawn = false
  try {
    const avatar = await loadImage(identity.avatar)
    const aw = avatar.naturalWidth || avatar.width || 300
    const ah = avatar.naturalHeight || avatar.height || 300
    const sc = Math.max((photoR * 2) / aw, (photoR * 2) / ah)
    const dw = aw * sc
    const dh = ah * sc
    ctx.drawImage(avatar, photoCx - dw / 2, photoCy - dh / 2, dw, dh)
    avatarDrawn = true
  } catch {
    avatarDrawn = false
  }
  if (!avatarDrawn) {
    ctx.fillStyle = BASE_BLUE
    ctx.fillRect(photoCx - photoR, photoCy - photoR, photoR * 2, photoR * 2)
    ctx.fillStyle = '#ffffff'
    ctx.font = `900 120px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(identity.name.slice(0, 1).toUpperCase(), photoCx, photoCy + 6)
    ctx.textBaseline = 'alphabetic'
  }
  ctx.restore()
  // snowflake badge on the photo ring
  const badgeX = photoCx + photoR * 0.74
  const badgeY = photoCy + photoR * 0.74
  ctx.fillStyle = BASE_BLUE
  ctx.beginPath()
  ctx.arc(badgeX, badgeY, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.stroke()
  snowflake(ctx, badgeX, badgeY, 18, '#ffffff', 3.2)

  // name, handle & detail chips to the right of the photo
  const tx = LX + 396
  const colW = 318
  ctx.fillStyle = BASE_BLUE
  ctx.font = `800 19px ${SANS}`
  ctx.textAlign = 'left'
  spaced(ctx, 'THIS PASSPORT BELONGS TO', tx + colW / 2, LY + 300, 2.6)
  ctx.fillStyle = NAVY
  ctx.textAlign = 'left'
  fitText(ctx, identity.name, tx, LY + 372, colW, 56, 900, SERIF)
  // gold underline squiggle
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(tx, LY + 394)
  ctx.quadraticCurveTo(tx + 90, LY + 404, tx + 180, LY + 392)
  ctx.quadraticCurveTo(tx + 230, LY + 386, tx + 270, LY + 396)
  ctx.stroke()
  // X handle pill
  ctx.fillStyle = '#eef3ff'
  rr(ctx, tx, LY + 418, colW, 56, 28)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,82,255,0.16)'
  ctx.lineWidth = 2
  rr(ctx, tx + 1, LY + 419, colW - 2, 54, 27)
  ctx.stroke()
  ctx.fillStyle = '#0f1419'
  ctx.beginPath()
  ctx.arc(tx + 32, LY + 446, 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 21px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText('X', tx + 32, LY + 453)
  ctx.fillStyle = BASE_BLUE
  ctx.textAlign = 'left'
  fitText(ctx, identity.handle, tx + 60, LY + 457, colW - 74, 32, 800, SANS)

  // detail cards
  const card = (cx: number, cy: number, w: number, h: number, label: string, value: string, fill: string, valueColor: string, accent?: boolean) => {
    ctx.save()
    ctx.shadowColor = 'rgba(20,32,74,0.14)'
    ctx.shadowBlur = 12
    ctx.shadowOffsetY = 4
    ctx.fillStyle = fill
    rr(ctx, cx, cy, w, h, 20)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = accent ? BASE_BLUE : 'rgba(201,143,30,0.42)'
    ctx.lineWidth = accent ? 3 : 2
    rr(ctx, cx + 1.5, cy + 1.5, w - 3, h - 3, 19)
    ctx.stroke()
    ctx.fillStyle = accent ? BASE_BLUE : 'rgba(20,32,74,0.6)'
    ctx.font = `800 17px ${SANS}`
    ctx.textAlign = 'center'
    spaced(ctx, label, cx + w / 2, cy + 34, 2.6)
    ctx.fillStyle = valueColor
    ctx.textAlign = 'center'
    fitText(ctx, value, cx + w / 2, cy + h - 22, w - 34, 32, 900, SANS)
  }
  card(LX + 56, LY + 600, 316, 104, 'PASSPORT NO.', identity.number, '#eef3ff', NAVY, true)
  card(LX + 388, LY + 600, 326, 104, 'EDITION', identity.edition, '#fff4d9', '#8a5a12')

  // festive stamps cluster on the lower right of the left page (inside the page margins)
  // stamp 1: red tree stamp
  ctx.save()
  ctx.translate(LX + 586, LY + 768)
  ctx.rotate(-0.09)
  ctx.fillStyle = 'rgba(20,32,74,0.16)'
  rr(ctx, -44 + 3, -52 + 5, 88, 104, 8)
  ctx.fill()
  ctx.fillStyle = '#fffdf8'
  rr(ctx, -44, -52, 88, 104, 6)
  ctx.fill()
  ctx.strokeStyle = RED
  ctx.lineWidth = 3
  rr(ctx, -37, -45, 74, 90, 4)
  ctx.stroke()
  ctx.fillStyle = '#ffe9ec'
  rr(ctx, -33, -41, 66, 58, 2)
  ctx.fill()
  cartoonTree(ctx, 0, 10, 46)
  ctx.fillStyle = RED_DARK
  ctx.textAlign = 'center'
  ctx.font = `900 14px ${SANS}`
  ctx.fillText('BASED', 0, 26)
  ctx.fillText('CHRISTMAS', 0, 39, 60)
  perforate(ctx, 44, 52)
  ctx.restore()

  // stamp 2: blue Base stamp with the new ornament logo
  ctx.save()
  ctx.translate(LX + 694, LY + 764)
  ctx.rotate(0.07)
  ctx.fillStyle = 'rgba(20,32,74,0.16)'
  rr(ctx, -46 + 3, -48 + 5, 92, 96, 8)
  ctx.fill()
  ctx.fillStyle = '#fffdf8'
  rr(ctx, -46, -48, 92, 96, 6)
  ctx.fill()
  const bg2 = ctx.createLinearGradient(0, -42, 0, 42)
  bg2.addColorStop(0, '#0a3fd6')
  bg2.addColorStop(1, BASE_BLUE)
  ctx.fillStyle = bg2
  rr(ctx, -39, -41, 78, 66, 8)
  ctx.fill()
  // white plate + the ornament logo (original colours, aspect ratio kept)
  ctx.fillStyle = '#ffffff'
  rr(ctx, -24, -40, 48, 48, 10)
  ctx.fill()
  drawLogo(-21, -37, 42, 8)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = `900 15px ${SANS}`
  ctx.fillText('DEC 25 · 2026', 0, 22, 76)
  star(ctx, -31, -33, 6, 2.6, GOLD)
  star(ctx, 31, -33, 6, 2.6, GOLD)
  perforate(ctx, 46, 48)
  ctx.restore()

  // round postmark overlapping the stamps
  ctx.save()
  ctx.globalAlpha = 0.86
  circularPostmark(ctx, LX + 664, LY + 862, 54, '#b3262e', ['BASED', 'CHRISTMAS', '2026'], -0.22)
  ctx.restore()

  // caption under the stamps
  ctx.fillStyle = 'rgba(20,32,74,0.64)'
  ctx.textAlign = 'center'
  fitText(ctx, 'a keepsake from the warmest Christmas village', LX + 272, LY + 864, 430, 26, 700, HAND)

  // holly + string lights along the bottom of the left page (kept inside the page)
  holly(ctx, LX + 84, LY + 918, 1.15, -0.5)
  stringLights(ctx, LX + 150, LX + 560, LY + 924, 14, 9)
  // scattered snowflakes
  for (const [fx, fy, fr, fa] of [[0.93, 0.52, 12, 0.22], [0.083, 0.762, 14, 0.22], [0.63, 0.578, 11, 0.2]] as Array<[number, number, number, number]>) {
    snowflake(ctx, LX + LW * fx, LY + pageH * fy, fr, BASE_BLUE, 2.6, fa)
  }
  ctx.restore()

  // ── RIGHT PAGE — illustrated scene, stamps, signature ──────────────────────
  const RX = rightX
  const RY = pageY
  const RW = pageW
  ctx.save()
  rr(ctx, RX, RY, RW, pageH, 26)
  ctx.clip()
  ctx.fillStyle = BASE_BLUE
  ctx.font = `800 20px ${SANS}`
  ctx.textAlign = 'center'
  spaced(ctx, 'A CHRISTMAS ON BASE', RX + RW / 2, RY + 68, 5)
  ctx.fillStyle = NAVY
  ctx.textAlign = 'center'
  fitText(ctx, 'Many trees. One community.', RX + RW / 2, RY + 122, RW - 120, 46, 800, SERIF)
  ctx.fillStyle = BASE_BLUE
  fitText(ctx, 'One Christmas on Base.', RX + RW / 2, RY + 172, RW - 120, 46, 800, SERIF)

  // illustrated scene
  drawWinterScene(ctx, RX + 46, RY + 200, RW - 92, 368)

  // festive stamps row on the right page
  const sy0 = RY + 598
  // (a) circular gold stamp
  ctx.save()
  ctx.globalAlpha = 0.95
  circularPostmark(ctx, RX + 136, sy0 + 74, 68, GOLD_DEEP, ['BASED', 'CHRISTMAS', '2026'], 0.12)
  ctx.restore()
  // (b) green snowman stamp
  ctx.save()
  ctx.translate(RX + 300, sy0 + 70)
  ctx.rotate(-0.06)
  ctx.fillStyle = 'rgba(20,32,74,0.16)'
  rr(ctx, -52 + 3, -58 + 5, 104, 116, 8)
  ctx.fill()
  ctx.fillStyle = '#fffdf8'
  rr(ctx, -52, -58, 104, 116, 6)
  ctx.fill()
  ctx.fillStyle = '#eaf7ef'
  rr(ctx, -42, -48, 84, 70, 4)
  ctx.fill()
  ctx.strokeStyle = GREEN
  ctx.lineWidth = 3
  rr(ctx, -45, -51, 90, 102, 4)
  ctx.stroke()
  cartoonSnowman(ctx, 0, 22, 0.66)
  ctx.fillStyle = GREEN_DARK
  ctx.textAlign = 'center'
  ctx.font = `900 15px ${SANS}`
  ctx.fillText('WISHES 2027', 0, 48, 88)
  perforate(ctx, 52, 58)
  ctx.restore()
  // (c) red sleigh stamp (same corrected sleigh: reindeer in front, flying to the right)
  ctx.save()
  ctx.translate(RX + 462, sy0 + 68)
  ctx.rotate(0.07)
  ctx.fillStyle = 'rgba(20,32,74,0.16)'
  rr(ctx, -58 + 3, -54 + 5, 116, 108, 8)
  ctx.fill()
  ctx.fillStyle = '#fffdf8'
  rr(ctx, -58, -54, 116, 108, 6)
  ctx.fill()
  ctx.fillStyle = '#ffeef0'
  rr(ctx, -47, -44, 94, 62, 4)
  ctx.fill()
  ctx.strokeStyle = RED
  ctx.lineWidth = 3
  rr(ctx, -50, -47, 100, 94, 4)
  ctx.stroke()
  cartoonSleigh(ctx, -4, -4, 0.4, false)
  ctx.fillStyle = RED_DARK
  ctx.textAlign = 'center'
  ctx.font = `900 15px ${SANS}`
  ctx.fillText('NORTH POLE', 0, 40, 100)
  perforate(ctx, 58, 54)
  ctx.restore()
  // (d) Base-blue greeting stamp
  ctx.save()
  ctx.translate(RX + 640, sy0 + 72)
  ctx.rotate(-0.08)
  ctx.fillStyle = BASE_BLUE
  rr(ctx, -68, -46, 136, 92, 16)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth = 2.5
  rr(ctx, -60, -38, 120, 76, 11)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = `900 26px ${SERIF}`
  ctx.fillText('Merry', 0, -8)
  ctx.fillText('Christmas', 0, 20, 112)
  star(ctx, -46, -26, 7, 3, GOLD)
  star(ctx, 46, 26, 7, 3, GOLD)
  ctx.restore()

  // motto ribbon
  ctx.save()
  ctx.shadowColor = 'rgba(20,32,74,0.12)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  ctx.fillStyle = '#eef3ff'
  rr(ctx, RX + 150, RY + 768, RW - 300, 52, 26)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(0,82,255,0.16)'
  ctx.lineWidth = 2
  rr(ctx, RX + 151, RY + 769, RW - 302, 50, 25)
  ctx.stroke()
  ctx.fillStyle = BASE_BLUE
  ctx.font = `800 24px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText('✦  Warmest wishes for 2027  ✦', RX + RW / 2, RY + 801, RW - 330)

  // signature
  ctx.fillStyle = NAVY
  ctx.font = `700 42px ${HAND}`
  ctx.textAlign = 'center'
  ctx.fillText('The Based Christmas community', RX + RW / 2, RY + 880, RW - 240)
  ctx.strokeStyle = 'rgba(20,32,74,0.45)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(RX + 170, RY + 898)
  ctx.lineTo(RX + RW - 170, RY + 898)
  ctx.stroke()
  ctx.fillStyle = 'rgba(20,32,74,0.62)'
  ctx.font = `800 17px ${SANS}`
  spaced(ctx, 'SIGNATURE', RX + RW / 2, RY + 922, 4)
  // footnote (inside the page, clear of the bottom edge)
  ctx.fillStyle = 'rgba(20,32,74,0.55)'
  ctx.font = `700 18px ${SANS}`
  ctx.fillText('Based Christmas · Christmas 2026 Edition · Collectible keepsake', RX + RW / 2, RY + 964, RW - 140)

  // holly + snowflakes in the right page corners
  holly(ctx, RX + RW - 60, RY + pageH - 66, 0.9, 0.6)
  snowflake(ctx, RX + 82, RY + 66, 18, BASE_BLUE, 2.8, 0.35)
  snowflake(ctx, RX + RW - 82, RY + 66, 18, BASE_BLUE, 2.8, 0.35)
  ctx.restore()

  // ── Book fold: subtle page curvature shading toward the gutter ─────────────
  foldShading(ctx, leftX, pageY, pageW, pageH, 26, 'right')
  foldShading(ctx, rightX, pageY, pageW, pageH, 26, 'left')
  // crisp crease right down the centre of the spine
  const crease = ctx.createLinearGradient(midX - 10, 0, midX + 10, 0)
  crease.addColorStop(0, 'rgba(255,255,255,0)')
  crease.addColorStop(0.42, 'rgba(0,0,0,0.4)')
  crease.addColorStop(0.5, 'rgba(0,0,0,0.6)')
  crease.addColorStop(0.58, 'rgba(255,255,255,0.1)')
  crease.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = crease
  ctx.fillRect(midX - 10, pageY - 4, 20, pageH + 8)

  // ── SPINE — ribbon bookmark & star ─────────────────────────────────────────
  const rib = ctx.createLinearGradient(midX - 22, 0, midX + 22, 0)
  rib.addColorStop(0, '#b81f2d')
  rib.addColorStop(0.45, '#d62839')
  rib.addColorStop(0.6, '#e24b57')
  rib.addColorStop(1, '#a81c2c')
  ctx.save()
  ctx.fillStyle = rib
  ctx.shadowColor = 'rgba(0,0,0,0.42)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 5
  ctx.beginPath()
  ctx.moveTo(midX - 22, pageY - 4)
  ctx.lineTo(midX + 22, pageY - 4)
  ctx.lineTo(midX + 22, pageY + 132)
  ctx.lineTo(midX, pageY + 108)
  ctx.lineTo(midX - 22, pageY + 132)
  ctx.closePath()
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fillRect(midX - 14, pageY - 4, 5, 122)
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  ctx.fillRect(midX + 12, pageY - 4, 4, 122)
  ctx.restore()
  star(ctx, midX, pageY + 34, 20, 9, GOLD, 0, '#fff3c4', 3)

  return canvas.toDataURL('image/png')
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}
