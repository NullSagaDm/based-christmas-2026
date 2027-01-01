// Renders the canonical "December 25" snapshot angle from the live 3D scene and
// writes public/assets/snapshot-preview.webp (the poster shown before any live capture).
// Usage: node scripts/poster.mjs [url]   (default url: http://127.0.0.1:4174)
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:4174'
const outDir = path.resolve('public/assets')
const tmpPng = '/tmp/bc-snapshot-poster.png'
const outWebp = path.join(outDir, 'snapshot-preview.webp')

const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'],
})
const page = await (await browser.newContext({ viewport: { width: 1500, height: 800 }, deviceScaleFactor: 1 })).newPage()
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)))
await page.goto(`${base}/?quality=high&still=1&scale=1.5`, { waitUntil: 'load', timeout: 180000 })
await page.waitForFunction(() => !!window.__bc, null, { timeout: 60000 })
await page.waitForTimeout(5500)
// the poster is artwork only: hide every DOM overlay so we capture just the 3D canvas
await page.addStyleTag({ content: '.hud-vignette,.topbar,.intro-hint,.dock-wrap,.hover-tag,.toast-layer{display:none !important}' })
await page.evaluate(() => window.__bcRig.snapTo('snapshot'))
// render a few frames so snow/sparkle shaders and shadows settle
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => window.__bc.invalidate())
  await page.waitForTimeout(350)
}
const canvas = page.locator('canvas').first()
await canvas.screenshot({ path: tmpPng, timeout: 120000 })
await browser.close()

execFileSync('magick', [tmpPng, '-strip', '-quality', '86', '-define', 'webp:method=6', outWebp])
const st = fs.statSync(outWebp)
console.log(`poster written: ${outWebp} (${(st.size / 1024).toFixed(0)} KB)`)
