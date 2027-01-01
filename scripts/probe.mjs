import { chromium } from 'playwright'
const url = process.argv[2] || 'http://127.0.0.1:4174/?quality=high'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
const errs = []
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.type(), m.text().slice(0, 300)) })
page.on('pageerror', e => { errs.push(e); console.log('[pageerror]', e.message.slice(0, 800)) })
await page.goto(url, { waitUntil: 'load', timeout: 90000 })
await page.waitForTimeout(14000)
const info = await page.evaluate(async () => {
  const bc = window.__bc
  const gl = bc?.gl
  const r = gl?.info?.render
  const mem = gl?.info?.memory
  const t0 = performance.now(); const f0 = r?.frame ?? 0
  await new Promise(res => setTimeout(res, 4000))
  const frames = (r?.frame ?? 0) - f0
  return { fps: +(frames / ((performance.now() - t0) / 1000)).toFixed(2), calls: r?.calls, triangles: r?.triangles, geometries: mem?.geometries, textures: mem?.textures, programs: gl?.info?.programs?.length, canvas: [gl?.domElement.width, gl?.domElement.height] }
})
console.log('INFO', JSON.stringify(info))
await browser.close()
