// Smoke test against the deployed static server (default: http://127.0.0.1:3301).
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:3301'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage()
const errors = []; const failed = []; const requests = []
page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)) } })
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message.slice(0, 400)) })
page.on('requestfailed', r => { failed.push(r.url()); console.log('[requestfailed]', r.url()) })
page.on('response', r => { if (r.status() >= 400) console.log('[http ' + r.status() + ']', r.url()) })
page.on('request', r => requests.push(r.url()))
const t0 = Date.now()
await page.goto(`${base}/?quality=low&still=1&scale=0.8`, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('canvas', { timeout: 30000 })
const loadMs = Date.now() - t0
await page.waitForTimeout(5000)
for (let i = 0; i < 4; i++) { await page.evaluate(() => window.__bc?.invalidate?.()); await page.waitForTimeout(120) }
const info = await page.evaluate(() => {
  const c = document.querySelector('canvas'); const gl = window.__bc?.gl
  return { title: document.title, canvas: [c.width, c.height], calls: gl?.info?.render?.calls, triangles: gl?.info?.render?.triangles, quality: window.__bc?.useApp.getState().quality, dockButtons: document.querySelectorAll('.dock-btn').length }
})
console.log('loaded in', loadMs, 'ms', JSON.stringify(info))
await page.getByRole('button', { name: /Add your ornament/ }).click()
await page.waitForTimeout(700)
console.log('ornament studio dialog open:', (await page.locator('[role="dialog"]').count()) > 0)
await page.screenshot({ path: 'docs/screenshots/80-production-studio.png', timeout: 60000 })
await page.keyboard.press('Escape'); await page.waitForTimeout(400)
const external = requests.filter(u => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:'))
console.log('requests:', requests.length, 'external:', external.length, external.slice(0, 5))
console.log(errors.length ? `ERRORS: ${errors.length}` : 'no page errors', failed.length ? `FAILED: ${failed.length}` : 'no failed requests')
await browser.close()
