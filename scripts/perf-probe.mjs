// Phase 1.2 performance probe (§21): records MEASURED numbers only — no estimated FPS.
//   node scripts/perf-probe.mjs [baseUrl] [outJson]
// The build server has no GPU: Chromium renders with SwiftShader (CPU rasteriser), so the
// frame rate below is a software-rendering figure, not a phone/laptop GPU figure. Draw calls,
// triangles, texture and geometry counts are renderer-independent scene statistics.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:4174'
const outJson = process.argv[3] || 'docs/phase1.2-perf.json'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const t0 = Date.now()
await page.goto(`${base}/?quality=high`, { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => !!window.__bc && !!window.__bcPick, null, { timeout: 90000 })
const sceneReadyMs = Date.now() - t0
await page.waitForTimeout(12000) // let shaders compile, frames settle, intro finish
const measure = async (label) => {
  const m = await page.evaluate(async () => {
    const bc = window.__bc
    const gl = bc.gl
    const r = gl.info.render
    const mem = gl.info.memory
    // frame rate over 6 s of real animation (software GL on this server)
    const t0 = performance.now()
    const f0 = r.frame
    await new Promise((res) => setTimeout(res, 6000))
    const dt = (performance.now() - t0) / 1000
    const frames = r.frame - f0
    const rt = performance.getEntriesByType('navigation')[0]
    return {
      fpsSoftwareGL: +(frames / dt).toFixed(2),
      framesInWindow: frames,
      windowSeconds: +dt.toFixed(2),
      drawCalls: r.calls,
      triangles: r.triangles,
      points: r.points,
      lines: r.lines,
      geometries: mem.geometries,
      textures: mem.textures,
      programs: gl.info.programs?.length ?? null,
      canvas: [gl.domElement.width, gl.domElement.height],
      pixelRatio: gl.getPixelRatio(),
      domContentLoadedMs: Math.round(rt.domContentLoadedEventEnd),
      loadEventMs: Math.round(rt.loadEventEnd),
      jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
      ornaments: { community: window.__bcPick.targets().filter((t) => t.kind === 'ornament').length, base: window.__bcPick.targets().filter((t) => t.kind === 'base').length },
      quality: bc.useApp.getState().quality,
      cards: document.querySelectorAll('canvas').length,
    }
  })
  console.log(label, JSON.stringify(m))
  return m
}
await page.evaluate(() => window.__bcRig.snapTo('overview'))
await page.waitForTimeout(1500)
const overview = await measure('overview (sprites off, default)')

// sprite test mode comparison: draw calls with the three billboard sprites
await page.goto(`${base}/?quality=high&sprites=1`, { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => !!window.__bc && !!window.__bcPick, null, { timeout: 90000 })
await page.waitForTimeout(10000)
await page.evaluate(() => window.__bcRig.snapTo('overview'))
await page.waitForTimeout(1500)
const spritesOverview = await measure('overview (?sprites=1)')

// low quality
await page.goto(`${base}/?quality=low`, { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => !!window.__bc && !!window.__bcPick, null, { timeout: 90000 })
await page.waitForTimeout(10000)
await page.evaluate(() => window.__bcRig.snapTo('overview'))
await page.waitForTimeout(1500)
const low = await measure('overview (quality=low)')
await browser.close()

// transfer sizes of the built app (gzip, as served by server/static-server.mjs)
const dist = path.resolve('dist')
const assets = fs.readdirSync(path.join(dist, 'assets'))
const sizes = {}
for (const f of assets) {
  const p = path.join(dist, 'assets', f)
  const st = fs.statSync(p)
  if (!/\.(js|css|woff2?)$/.test(f)) continue
  let gz = st.size
  try {
    gz = execFileSync('bash', ['-c', `gzip -6 -c "${p}" | wc -c`]).toString().trim() | 0
  } catch {}
  const kind = f.endsWith('.js') ? 'js' : f.endsWith('.css') ? 'css' : 'font'
  sizes[kind] ||= { files: 0, raw: 0, gzip: 0 }
  sizes[kind].files++
  sizes[kind].raw += st.size
  sizes[kind].gzip += gz
}
const publicAssets = ['fallback-village.webp', 'fallback-village-mobile.webp', 'snapshot-preview.webp', 'base-logo.jpg', 'characters', 'people']
const extra = {}
for (const a of publicAssets) {
  const p = path.join(dist, 'assets', a)
  if (!fs.existsSync(p)) continue
  const st = fs.statSync(p)
  if (st.isDirectory()) extra[a] = { files: fs.readdirSync(p).length, bytes: fs.readdirSync(p).reduce((s, f) => s + fs.statSync(path.join(p, f)).size, 0) }
  else extra[a] = { bytes: st.size }
}
const out = {
  generatedAt: new Date().toISOString(),
  target: base,
  environment: 'Headless Chromium on the 4-vCPU build server, no GPU — WebGL runs on SwiftShader (CPU). fpsSoftwareGL is a software-rasteriser figure, not a GPU/phone figure.',
  sceneReadyMs,
  overview,
  spritesOverview,
  lowQualityOverview: low,
  bundle: sizes,
  publicAssets: extra,
  pageErrors: errors.length,
}
fs.writeFileSync(outJson, JSON.stringify(out, null, 1))
console.log('wrote', outJson)
