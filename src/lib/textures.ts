// Procedural 2D textures drawn on <canvas>. Everything here is generated at
// runtime (no external image assets) so the world stays self-contained.

import * as THREE from 'three'
import { rngFor } from './rng'

const cache = new Map<string, THREE.CanvasTexture>()

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function finish(c: HTMLCanvasElement, opts: { repeat?: boolean; srgb?: boolean } = {}): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c)
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
  }
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Soft radial glow — the workhorse of every sparkling light in the scene. */
export function glowTexture(color = '#ffd27a', core = '#ffffff', key?: string): THREE.CanvasTexture {
  const k = key ?? `glow:${color}:${core}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, core)
  g.addColorStop(0.18, core)
  g.addColorStop(0.34, color)
  g.addColorStop(0.68, hexA(color, 0.28))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Soft round snowflake / bokeh sprite. */
export function softDotTexture(): THREE.CanvasTexture {
  const k = 'softdot'
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.8, 'rgba(230,240,255,0.25)')
  g.addColorStop(1, 'rgba(230,240,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** A six-armed snowflake sprite for falling snow. */
export function snowflakeTexture(): THREE.CanvasTexture {
  const k = 'snowflake'
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(64, 64)
  ctx.translate(32, 32)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -22)
    ctx.moveTo(0, -13)
    ctx.lineTo(6, -18)
    ctx.moveTo(0, -13)
    ctx.lineTo(-6, -18)
    ctx.stroke()
  }
  // soft centre glow
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 12)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, Math.PI * 2)
  ctx.fill()
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Ring / halo texture for hover highlights. */
export function ringTexture(color = '#ffd98a'): THREE.CanvasTexture {
  const k = `ring:${color}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 70, 128, 128, 124)
  g.addColorStop(0, hexA(color, 0))
  g.addColorStop(0.55, hexA(color, 0.05))
  g.addColorStop(0.8, hexA(color, 0.95))
  g.addColorStop(0.9, hexA(color, 0.5))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const tex = finish(c, { srgb: false })
  cache.set(k, tex)
  return tex
}

/** 4-step ramp used by MeshToonMaterial for that soft animated-movie shading. */
export function toonGradientMap(): THREE.DataTexture {
  const k = 'toon-gradient'
  const hit = cache.get(k) as unknown as THREE.DataTexture | undefined
  if (hit) return hit
  const steps = [88, 152, 214, 255]
  const data = new Uint8Array(steps.length * 4)
  steps.forEach((v, i) => {
    data[i * 4] = v
    data[i * 4 + 1] = v
    data[i * 4 + 2] = v
    data[i * 4 + 3] = 255
  })
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat)
  tex.minFilter = THREE.NearestFilter
  tex.magFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  cache.set(k, tex as unknown as THREE.CanvasTexture)
  return tex
}

export interface BadgeOpts {
  bg?: string | null
  fg?: string
  stroke?: string
  font?: string
  size?: number
  sub?: string
  subColor?: string
  border?: string
  radius?: number
}

/** Text badge drawn to a canvas — chest prints, cap lettering, labels. */
export function badgeTexture(lines: string | string[], opts: BadgeOpts = {}, keyPart?: string): THREE.CanvasTexture {
  const textLines = Array.isArray(lines) ? lines : [lines]
  const k = `badge:${textLines.join('|')}:${JSON.stringify(opts)}:${keyPart ?? ''}`
  const hit = cache.get(k)
  if (hit) return hit
  const W = 512
  const H = 512
  const [c, ctx] = makeCanvas(W, H)
  if (opts.bg) {
    ctx.fillStyle = opts.bg
    roundedRect(ctx, 0, 0, W, H, opts.radius ?? 48)
    ctx.fill()
    if (opts.border) {
      ctx.strokeStyle = opts.border
      ctx.lineWidth = 14
      roundedRect(ctx, 10, 10, W - 20, H - 20, (opts.radius ?? 48) - 6)
      ctx.stroke()
    }
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const n = textLines.length
  const fontSize = opts.size ?? 150
  const lineH = fontSize * 1.05
  textLines.forEach((line, i) => {
    const y = H / 2 + (i - (n - 1) / 2) * lineH
    ctx.font = opts.font ?? `900 ${fontSize}px "Nunito Sans Variable", "Arial Black", sans-serif`
    if (opts.stroke) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = fontSize * 0.14
      ctx.strokeStyle = opts.stroke
      ctx.strokeText(line, W / 2, y, W * 0.9)
    }
    ctx.fillStyle = opts.fg ?? '#ffffff'
    ctx.fillText(line, W / 2, y, W * 0.9)
  })
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Plaid / tartan fabric pattern. */
export function plaidTexture(base: string, accent: string, dark: string): THREE.CanvasTexture {
  const k = `plaid:${base}:${accent}:${dark}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 128, 128)
  ctx.globalAlpha = 0.75
  ctx.fillStyle = dark
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(i * 32 + 8, 0, 14, 128)
    ctx.fillRect(0, i * 32 + 8, 128, 14)
  }
  ctx.globalAlpha = 0.85
  ctx.fillStyle = accent
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(i * 32 + 26, 0, 3, 128)
    ctx.fillRect(0, i * 32 + 26, 128, 3)
  }
  ctx.globalAlpha = 1
  const tex = finish(c, { repeat: true })
  cache.set(k, tex)
  return tex
}

/** Round "pixel checker" mask used by the pixel-masked character. */
export function pixelMaskTexture(): THREE.CanvasTexture {
  const k = 'pixel-mask'
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#0f1116'
  ctx.fillRect(0, 0, 256, 256)
  const palette = ['#e63946', '#f4c95d', '#2a9d8f', '#3f7bff', '#f1f1f1', '#2a9d8f', '#e63946', '#f4c95d']
  const cell = 32
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5
      const dy = y - 3.5
      if (dx * dx + dy * dy > 15.5) continue
      if ((x + y) % 3 === 2 && (x * y) % 2 === 0) continue
      ctx.fillStyle = palette[(x * 3 + y * 5 + ((x ^ y) % 3)) % palette.length]
      ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4)
    }
  }
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Gold-foil style plaque for wooden signs. */
export function plaqueTexture(title: string, subtitle = '', opts: { bg?: string; fg?: string; accent?: string; icon?: boolean } = {}): THREE.CanvasTexture {
  const k = `plaque:${title}:${subtitle}:${JSON.stringify(opts)}`
  const hit = cache.get(k)
  if (hit) return hit
  const W = 768
  const H = 256
  const [c, ctx] = makeCanvas(W, H)
  const bg = opts.bg ?? '#1c2c5e'
  const fg = opts.fg ?? '#ffe1a0'
  const accent = opts.accent ?? '#ffd166'
  ctx.fillStyle = bg
  roundedRect(ctx, 0, 0, W, H, 44)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 10
  roundedRect(ctx, 12, 12, W - 24, H - 24, 36)
  ctx.stroke()
  ctx.strokeStyle = hexA(accent, 0.35)
  ctx.lineWidth = 3
  roundedRect(ctx, 28, 28, W - 56, H - 56, 26)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = fg
  ctx.font = '700 84px "Fraunces Variable", Georgia, serif'
  ctx.fillText(title, W / 2, subtitle ? H / 2 - 22 : H / 2 + 4, W - 120)
  if (subtitle) {
    ctx.fillStyle = hexA(fg, 0.8)
    ctx.font = '700 34px "Nunito Sans Variable", sans-serif'
    ctx.fillText(subtitle.toUpperCase(), W / 2, H / 2 + 62, W - 140)
  }
  if (opts.icon) {
    // two little snow stars
    ctx.fillStyle = accent
    for (const sx of [70, W - 70]) {
      starPath(ctx, sx, H / 2, 26, 11, 5)
      ctx.fill()
    }
  }
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

export function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, points = 5) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points
    const r = i % 2 === 0 ? outer : inner
    const x = cx + Math.cos(a) * r
    const y = cy - Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

export function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

/** #rrggbb + alpha → rgba() string. */
export function hexA(hex: string, alpha: number): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((ch) => ch + ch).join('') : h
  const num = parseInt(full, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Soft vertical gradient plane (used for inner ornament backglow). */
export function backglowTexture(color = '#4d7dff'): THREE.CanvasTexture {
  const k = `backglow:${color}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, hexA(color, 0.95))
  g.addColorStop(0.45, hexA(color, 0.45))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Large soft warm light pool laid on the snow around a tree (additive). */
export function lightPoolTexture(color = '#ffbe6a'): THREE.CanvasTexture {
  const k = `lightpool:${color}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128)
  g.addColorStop(0, hexA(color, 0.96))
  g.addColorStop(0.3, hexA(color, 0.82))
  g.addColorStop(0.56, hexA(color, 0.46))
  g.addColorStop(0.8, hexA(color, 0.14))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Four-point star glint for the brightest night-sky stars. */
export function starFlareTexture(color = '#e8f0ff'): THREE.CanvasTexture {
  const k = `starflare:${color}`
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 40)
  g.addColorStop(0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.22, hexA(color, 0.55))
  g.addColorStop(0.6, hexA(color, 0.12))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  // rays
  ctx.globalCompositeOperation = 'lighter'
  for (const [w, h] of [[120, 2.2], [2.2, 120]]) {
    const rg = ctx.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2)
    rg.addColorStop(0, hexA(color, 0))
    rg.addColorStop(0.5, 'rgba(255,255,255,0.85)')
    rg.addColorStop(1, hexA(color, 0))
    ctx.fillStyle = rg
    ctx.fillRect(64 - w / 2, 64 - h / 2, w, h)
  }
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Worn, trodden-snow strip used for the village paths (u runs along the path, v across it). */
export function snowPathTexture(): THREE.CanvasTexture {
  const k = 'snowpath-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const W = 512, H = 96
  const [c, ctx] = makeCanvas(W, H)
  // packed-snow base, slightly cooler than the fresh snow around it
  ctx.fillStyle = '#b6c9ec'
  ctx.fillRect(0, 0, W, H)
  const rng = rngFor('snow-path-tex-v1')
  // soft tonal patches + tiny sparkle grains
  const tones = ['#d7e4fa', '#a6bce6', '#cbdbf6', '#b3c7ec', '#e4eefc']
  for (let i = 0; i < 130; i++) {
    const x = rng() * W, y = 10 + rng() * (H - 20)
    const rx = 10 + rng() * 34, ry = 5 + rng() * 14
    ctx.globalAlpha = 0.06 + rng() * 0.14
    ctx.fillStyle = tones[Math.floor(rng() * tones.length)]
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.6, 0, Math.PI * 2)
    ctx.fill()
    if (x < 40) { ctx.beginPath(); ctx.ellipse(x + W, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill() }
    if (x > W - 40) { ctx.beginPath(); ctx.ellipse(x - W, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.globalAlpha = 1
  // a few faint boot-smudged streaks along the walking direction
  for (let i = 0; i < 40; i++) {
    const x = rng() * W, y = 16 + rng() * (H - 32)
    ctx.strokeStyle = 'rgba(168, 188, 226, 0.16)'
    ctx.lineWidth = 1 + rng() * 2.5
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 20 + rng() * 50, y + (rng() - 0.5) * 6)
    ctx.stroke()
  }
  // irregular soft borders: eat into the top and bottom edges
  ctx.globalCompositeOperation = 'destination-out'
  for (const side of [0, 1]) {
    for (let i = 0; i < 60; i++) {
      const x = rng() * W
      const rad = 10 + rng() * 18
      const cy = side === 0 ? -rad * 0.25 + rng() * 9 : H + rad * 0.25 - rng() * 9
      const g = ctx.createRadialGradient(x, cy, 0, x, cy, rad)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(0.55, 'rgba(0,0,0,0.9)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(x, cy, rad, rad * 0.85, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const gg = ctx.createLinearGradient(0, side === 0 ? 0 : H, 0, side === 0 ? 26 : H - 26)
    gg.addColorStop(0, 'rgba(0,0,0,0.95)')
    gg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gg
    ctx.fillRect(0, side === 0 ? 0 : H - 26, W, 26)
  }
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  cache.set(k, tex)
  return tex
}

/** Runner groove pressed into the snow by Santa's sleigh (single rail strip; u runs along the track). */
export function sleighTrackTexture(): THREE.CanvasTexture {
  const k = 'sleigh-track-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const W = 256, H = 32
  const [c, ctx] = makeCanvas(W, H)
  const rng = rngFor('sleigh-track-tex-v1')
  // pressed groove: bluish packed snow, deepest in the middle, feathering to fresh snow at both edges
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(170,188,226,0)')
  g.addColorStop(0.16, 'rgba(150,172,216,0.55)')
  g.addColorStop(0.36, 'rgba(128,152,202,0.9)')
  g.addColorStop(0.5, 'rgba(116,141,194,0.96)')
  g.addColorStop(0.64, 'rgba(128,152,202,0.9)')
  g.addColorStop(0.84, 'rgba(150,172,216,0.55)')
  g.addColorStop(1, 'rgba(170,188,226,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // tiny chips and streaks dragged along the groove
  for (let i = 0; i < 44; i++) {
    const x = rng() * W, y = 5 + rng() * (H - 10)
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(96,120,174,0.35)' : 'rgba(216,228,250,0.42)'
    ctx.lineWidth = 0.8 + rng() * 1.4
    const len = 8 + rng() * 26
    const dy = (rng() - 0.5) * 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + len, y + dy)
    ctx.stroke()
    if (x + len > W) {
      ctx.beginPath()
      ctx.moveTo(x - W, y)
      ctx.lineTo(x + len - W, y + dy)
      ctx.stroke()
    }
  }
  // wind-blown breaks where the groove fades under loose snow (kept off-centre and sparse so the groove stays readable)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 7; i++) {
    const x = rng() * W, rx = 3 + rng() * 7, ry = 2.5 + rng() * 3.5
    ctx.globalAlpha = 0.5 + rng() * 0.4
    ctx.beginPath()
    ctx.ellipse(x, rng() < 0.5 ? 6 + rng() * 4 : H - 6 - rng() * 4, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  cache.set(k, tex)
  return tex
}

/** Single boot print (white on transparent; tinted by the footprint material). */
export function footprintTexture(): THREE.CanvasTexture {
  const k = 'footprint-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(48, 80)
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = '#ffffff'
  ctx.shadowBlur = 5
  // sole
  ctx.beginPath()
  ctx.ellipse(24, 31, 12, 19, 0, 0, Math.PI * 2)
  ctx.fill()
  // heel
  ctx.beginPath()
  ctx.ellipse(24, 62, 9, 11, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
  // hollow the middle a touch so the print reads as a tread
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.ellipse(24, 47, 4.5, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Soft horizontal mist band (white on transparent; tinted by the sprite material). */
export function mistTexture(): THREE.CanvasTexture {
  const k = 'mist-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const W = 256, H = 64
  const [c, ctx] = makeCanvas(W, H)
  const rng = rngFor('mist-tex-v1')
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(0.34, 'rgba(255,255,255,0.5)')
  g.addColorStop(0.62, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.86, 'rgba(255,255,255,0.32)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // thin the band irregularly so it reads as drifting wisps
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 46; i++) {
    const x = rng() * W, y = rng() * H
    const rx = 14 + rng() * 34, ry = 5 + rng() * 12
    const og = ctx.createRadialGradient(x, y, 0, x, y, rx)
    og.addColorStop(0, `rgba(0,0,0,${0.25 + rng() * 0.35})`)
    og.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = og
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ry / rx)
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // feather both ends
  ctx.globalCompositeOperation = 'destination-in'
  const hg = ctx.createLinearGradient(0, 0, W, 0)
  hg.addColorStop(0, 'rgba(0,0,0,0)')
  hg.addColorStop(0.16, 'rgba(0,0,0,1)')
  hg.addColorStop(0.84, 'rgba(0,0,0,1)')
  hg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hg
  ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Ground light pool under a lamp: hot centre, wide soft falloff (white on transparent; tinted by material). */
export function lampPoolTexture(): THREE.CanvasTexture {
  const k = 'lamp-pool-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.08, 'rgba(255,246,224,0.82)')
  g.addColorStop(0.22, 'rgba(255,224,168,0.52)')
  g.addColorStop(0.42, 'rgba(255,200,128,0.26)')
  g.addColorStop(0.68, 'rgba(255,184,104,0.09)')
  g.addColorStop(0.86, 'rgba(255,176,96,0.025)')
  g.addColorStop(1, 'rgba(255,170,90,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Soft, blurry coloured glints (tinsel / bauble reflections) arranged in a loose ring around the tree base. */
export function ornamentTintTexture(colors: string[], key: string, seed = 'ornament-tint-v1'): THREE.CanvasTexture {
  const k = `ornament-tint:${key}`
  const hit = cache.get(k)
  if (hit) return hit
  const S = 256
  const [c, ctx] = makeCanvas(S, S)
  const rng = rngFor(seed)
  ctx.globalCompositeOperation = 'lighter'
  const n = 34
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.3
    const rr = (0.42 + rng() * 0.36) * (S / 2)
    const x = S / 2 + Math.cos(a) * rr
    const y = S / 2 + Math.sin(a) * rr
    const rad = 10 + rng() * 16
    const col = colors[Math.floor(rng() * colors.length) % colors.length]
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, hexA(col, 0.5 + rng() * 0.25))
    g.addColorStop(0.5, hexA(col, 0.22))
    g.addColorStop(1, hexA(col, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Very soft, low-contrast lunar surface: faint maria and a few pale craters (equirect, seamless in x). */
export function moonTexture(): THREE.CanvasTexture {
  const k = 'moon-surface-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const W = 512, H = 256
  const [c, ctx] = makeCanvas(W, H)
  const base = ctx.createLinearGradient(0, 0, 0, H)
  base.addColorStop(0, '#f3e7c9')
  base.addColorStop(0.5, '#f6ebd0')
  base.addColorStop(1, '#eadcbb')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, W, H)
  const rng = rngFor('moon-surface-v1')
  const blob = (x: number, y: number, rx: number, ry: number, rot: number, color: string, alpha: number) => {
    for (const off of [-W, 0, W]) {
      ctx.save()
      ctx.translate(x + off, y)
      ctx.rotate(rot)
      ctx.scale(1, ry / rx)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
      g.addColorStop(0, hexA(color, alpha))
      g.addColorStop(0.6, hexA(color, alpha * 0.55))
      g.addColorStop(1, hexA(color, 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, rx, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  // soft maria (slightly darker warm grey)
  for (let i = 0; i < 20; i++) {
    const x = rng() * W, y = 26 + rng() * (H - 52)
    const rx = 26 + rng() * 58
    blob(x, y, rx, rx * (0.42 + rng() * 0.5), rng() * Math.PI, rng() < 0.7 ? '#d8c59c' : '#e6d6b2', 0.1 + rng() * 0.14)
  }
  // lighter highland patches
  for (let i = 0; i < 12; i++) {
    const x = rng() * W, y = 20 + rng() * (H - 40)
    const rx = 18 + rng() * 40
    blob(x, y, rx, rx * (0.45 + rng() * 0.45), rng() * Math.PI, '#fff6e2', 0.08 + rng() * 0.1)
  }
  // a few faint crater rings
  for (let i = 0; i < 22; i++) {
    const x = rng() * W, y = 28 + rng() * (H - 56)
    const r = 4 + rng() * 10
    for (const off of [-W, 0, W]) {
      ctx.strokeStyle = hexA('#cdb88d', 0.1 + rng() * 0.08)
      ctx.lineWidth = 1.5 + rng() * 1.2
      ctx.beginPath()
      ctx.arc(x + off, y, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = hexA('#fff4dc', 0.1 + rng() * 0.08)
      ctx.beginPath()
      ctx.arc(x + off - r * 0.12, y - r * 0.12, r * 0.55, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}

/** Hanging banner for the village entrance gate: "BASED CHRISTMAS · WELCOME · 2026". */
export function gateSignTexture(): THREE.CanvasTexture {
  const k = 'gate-sign-v1'
  const hit = cache.get(k)
  if (hit) return hit
  const W = 1024
  const H = 340
  const [c, ctx] = makeCanvas(W, H)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#243c80')
  g.addColorStop(1, '#13214a')
  ctx.fillStyle = g
  roundedRect(ctx, 0, 0, W, H, 56)
  ctx.fill()
  ctx.strokeStyle = '#ffd166'
  ctx.lineWidth = 14
  roundedRect(ctx, 14, 14, W - 28, H - 28, 46)
  ctx.stroke()
  ctx.strokeStyle = hexA('#ffd166', 0.4)
  ctx.lineWidth = 4
  roundedRect(ctx, 34, 34, W - 68, H - 68, 34)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffd166'
  for (const sx of [100, W - 100]) {
    starPath(ctx, sx, H / 2, 34, 14, 5)
    ctx.fill()
  }
  ctx.fillStyle = '#fff3d6'
  ctx.font = '700 104px "Fraunces Variable", Georgia, serif'
  ctx.fillText('BASED CHRISTMAS', W / 2, H / 2 - 34, W - 250)
  ctx.fillStyle = '#ffd166'
  ctx.font = '800 46px "Nunito Sans Variable", sans-serif'
  ctx.fillText('WELCOME  ·  2026', W / 2, H / 2 + 76)
  const tex = finish(c)
  cache.set(k, tex)
  return tex
}
