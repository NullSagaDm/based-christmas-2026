import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const origin = process.argv[2] ?? 'http://127.0.0.1:3301'
const finderOnly = process.argv.includes('--finder-only')
const output = 'docs/screenshots'
const scratch = await mkdtemp(join(tmpdir(), 'christmas-portfolio-'))
await mkdir(output, { recursive: true })

const browser = await chromium.launch({
  args: finderOnly ? ['--disable-webgl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
const failures = []
async function open(viewport, mobile = false) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 })
  page.on('pageerror', (error) => failures.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).origin === new URL(origin).origin) {
      failures.push(response.status() + ' ' + new URL(response.url()).pathname)
    }
  })
  await page.goto(origin + '/?still=1&quality=' + (mobile ? 'low' : 'high'), { timeout: 120000 })
  if (!finderOnly) {
    await page.waitForFunction(() => window.__bc?.gl.info.render.frame > 0, null, { timeout: 90000 })
    await page.waitForTimeout(1000)
    await page.evaluate(() => window.__bc.invalidate())
    await page.waitForTimeout(500)
  }
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function shot(page, name, directory = output) {
  const png = join(scratch, name + '.png')
  await page.screenshot({ path: png, timeout: 120000 })
  execFileSync(process.env.IMAGEMAGICK || 'convert', [png, '-strip', '-quality', '90', join(directory, name + '.webp')])
  console.log(join(directory, name + '.webp'))
}

try {
  const desktop = await open({ width: 1600, height: 900 })
  if (!finderOnly) {
    const hide = await desktop.addStyleTag({ content: '.topbar,.dock-wrap,.intro-hint,.toast-layer,.hud-vignette{display:none!important}' })
    await shot(desktop, 'village')
    await copyFile(join(output, 'village.webp'), 'public/assets/fallback-village.webp')
    await copyFile(join(output, 'village.webp'), 'public/assets/snapshot-preview.webp')
    await hide.evaluate((node) => node.remove())
  }
  await desktop.getByRole('button', { name: 'Find an ornament or a friend' }).click()
  await desktop.getByRole('textbox', { name: 'Search by X username or name' }).fill('Winter Guest')
  await desktop.getByText('Winter Guest 01', { exact: true }).first().waitFor()
  await desktop.waitForTimeout(500)
  await shot(desktop, 'ornament-finder')
  if (!finderOnly) {
    await desktop.getByRole('button', { name: 'Close', exact: true }).click()
    await desktop.getByRole('button', { name: 'Open Christmas passport' }).click()
    await desktop.waitForTimeout(1200)
    await shot(desktop, 'christmas-passport')
    await desktop.close()

    const mobile = await open({ width: 390, height: 844 }, true)
    await shot(mobile, 'mobile-village')
    await mobile.addStyleTag({ content: '.topbar,.dock-wrap,.intro-hint,.toast-layer,.hud-vignette{display:none!important}' })
    await shot(mobile, 'fallback-village-mobile', 'public/assets')
    await mobile.close()
  }
  if (failures.length) throw new Error(failures.join('\n'))
} finally {
  await browser.close()
}
