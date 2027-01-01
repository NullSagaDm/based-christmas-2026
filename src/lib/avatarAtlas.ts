// Featured-member avatar atlas.
//
// One 1024×768 texture holds the 48 round profile tiles of the featured community
// members in an 8×6 grid:
//   0..31 → the 32 original community profile pictures (original files, cover-cropped)
//   32..47 → the 16 additional community members (p34…p49, original photos)
// The featured ornaments are drawn with a single instanced mesh that samples its
// tile from this atlas via a per-instance UV offset — so all 48 photo ornaments cost
// ONE draw call and ONE texture. (Real community-member ornaments added through the
// database are rendered individually from their same-origin cached X avatar.)

import * as THREE from 'three'
import { PEOPLE } from '../data/people'
import { EXTRA_MEMBERS } from '../data/cast'

export const ATLAS_COLS = 8
export const ATLAS_ROWS = 6
export const TILE_PX = 128
export const ATLAS_PX = ATLAS_COLS * TILE_PX
export const ATLAS_PX_H = ATLAS_ROWS * TILE_PX
export const TILE_COUNT = ATLAS_COLS * ATLAS_ROWS
/** Photo tiles: 0..31 = PEOPLE, 32..47 = the 16 extra community members. */
export const PEOPLE_TILES = PEOPLE.length // 32
export const MEMBER_TILES = PEOPLE.length + EXTRA_MEMBERS.length // 48
export const EXTRA_MEMBER_TILE_START = PEOPLE_TILES // 32

let atlasCanvas: HTMLCanvasElement | null = null
let atlasPromise: Promise<HTMLCanvasElement> | null = null

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`avatar failed: ${src}`))
    img.src = src
  })
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number) {
  const s = Math.min(img.width, img.height)
  const sx = (img.width - s) / 2
  const sy = (img.height - s) / 2
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, size, size)
  ctx.clip()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, s, s, x, y, size, size)
  ctx.restore()
}

/** Build (once) the shared atlas canvas. */
export function getAtlasCanvas(): Promise<HTMLCanvasElement> {
  if (atlasCanvas) return Promise.resolve(atlasCanvas)
  if (atlasPromise) return atlasPromise
  atlasPromise = (async () => {
    const c = document.createElement('canvas')
    c.width = ATLAS_PX
    c.height = ATLAS_PX_H
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#0b1530'
    ctx.fillRect(0, 0, ATLAS_PX, ATLAS_PX_H)
    const images = await Promise.all([...PEOPLE, ...EXTRA_MEMBERS].map((p) => loadImage(p.avatar)))
    images.forEach((img, i) => {
      const col = i % ATLAS_COLS
      const row = Math.floor(i / ATLAS_COLS)
      drawCover(ctx, img, col * TILE_PX, row * TILE_PX, TILE_PX)
    })
    atlasCanvas = c
    return c
  })()
  return atlasPromise
}

export function getAtlasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/** UV offset (in atlas texture space, bottom-left origin) for an 8×6 tile. */
export function tileOffset(tile: number): [number, number] {
  const col = tile % ATLAS_COLS
  const rowFromTop = Math.floor(tile / ATLAS_COLS)
  return [col / ATLAS_COLS, (ATLAS_ROWS - 1 - rowFromTop) / ATLAS_ROWS]
}

/** Small data URL of one tile (for DOM panels), cached. */
const tileUrlCache = new Map<number, string>()
export function getTileDataUrl(tile: number): string {
  const hit = tileUrlCache.get(tile)
  if (hit) return hit
  const src = atlasCanvas
  if (!src) return ''
  const c = document.createElement('canvas')
  c.width = TILE_PX * 2
  c.height = TILE_PX * 2
  const ctx = c.getContext('2d')!
  const col = tile % ATLAS_COLS
  const row = Math.floor(tile / ATLAS_COLS)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, col * TILE_PX, row * TILE_PX, TILE_PX, TILE_PX, 0, 0, c.width, c.height)
  const url = c.toDataURL('image/png')
  tileUrlCache.set(tile, url)
  return url
}
