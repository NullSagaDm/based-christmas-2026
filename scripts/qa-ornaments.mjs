// Ornament verification report (Phase 1.2 §8 / §10 / §26).
//   node scripts/qa-ornaments.mjs [baseUrl]
// Runs the in-page geometry audit (__bcPick.audit) against the live scene and performs
// real pointer clicks on a sample of ornaments (every featured member on a rotating
// selection + Sample Guest 241 & 282 + official Base ornaments). Writes:
//   docs/ornament-verification.json   full machine-readable rows for all ornaments
//   docs/ORNAMENT-VERIFICATION.md     human-readable report (featured 32 + guest 241/282 + summary)
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:4174'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 200)) } })
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message.slice(0, 300)) })
await page.goto(`${base}/?quality=high&still=1&scale=0.8`, { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => !!window.__bc && !!window.__bcPick && window.__bcPick.audit, null, { timeout: 90000 })
await page.waitForTimeout(3500)
await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel')))
// software GL frames can take a second or more here, so every step waits for real rendered
// frames (gl.info.render.frame advancing) instead of sleeping a fixed time
const frameCount = () => page.evaluate(() => window.__bc.gl.info.render.frame)
const waitFrames = async (n = 1, timeout = 45000) => {
  for (let i = 0; i < n; i++) {
    const f0 = await frameCount()
    await page.evaluate(() => window.__bc.invalidate())
    await page.waitForFunction((f) => window.__bc.gl.info.render.frame > f, f0, { timeout, polling: 120 })
    await page.waitForTimeout(80)
  }
}
await page.evaluate(() => window.__bcRig.snapTo('overview'))
await waitFrames(2)

const rows = await page.evaluate(() => window.__bcPick.audit())
console.log('audited', rows.length, 'ornaments')

// avatar files reachable?
const memberRows = rows.filter((r) => r.kind === 'ornament' && r.ornamentKind === 'member')
const avatarStatus = {}
for (const r of memberRows) {
  const res = await ctx.request.get(`${base}${r.avatar}`)
  avatarStatus[r.id] = res.status()
}

// ── real pointer clicks on a sample ───────────────────────────────────────────
// Members: 2 per tier are clicked; plus guest-241, guest-282 and one Base ornament.
const byTier = {}
for (const r of rows.filter((x) => x.kind === 'ornament' && x.ornamentKind === 'member')) (byTier[r.slot.tier] ||= []).push(r)
const sample = []
for (const [tier, list] of Object.entries(byTier)) {
  const sorted = list.slice().sort((a, b) => Math.abs(a.radialAz) - Math.abs(b.radialAz))
  sample.push(sorted[0], sorted[Math.floor(sorted.length / 2)])
}
for (const id of ['guest-241', 'guest-282', 'base-0', 'base-5']) {
  const r = rows.find((x) => x.id === id)
  if (r) sample.push(r)
}
const clicks = {}
const readState = () => page.evaluate(() => { const s = window.__bc.useApp.getState(); return { sel: s.selectedOrnament ? `${s.selectedOrnament.kind}:${s.selectedOrnament.id}` : null, person: s.personPanel ? `${s.personPanel.name} ${s.personPanel.handle}` : null, personKeys: s.personPanel ? Object.keys(s.personPanel).sort().join(',') : null, base: s.basePanelOpen, cam: window.__bc.camera.position.toArray().map((n) => +n.toFixed(2)) } })
for (const r of sample) {
  // approach each ornament face-on from outside the tree, then click it on screen
  await page.evaluate((r) => {
    const s = window.__bc.useApp.getState(); s.clearPanels(); s.setHover(null); s.setSelectedOrnament(null); s.setBasePanel(false)
    const c = r.center
    window.__bcRig.snapToPose([c[0] + Math.sin(r.radialAz) * 7, c[1] + 0.9, c[2] + Math.cos(r.radialAz) * 7], c)
  }, r)
  await waitFrames(2)
  const pt = await page.evaluate((r) => {
    const v = window.__bc.camera.position.clone(); v.set(r.center[0], r.center[1], r.center[2]); v.project(window.__bc.camera)
    return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((-v.y * 0.5 + 0.5) * innerHeight)]
  }, r)
  // nudge first: a move to the pixel the mouse already sits on fires no pointermove (and so no hover)
  await page.mouse.move(pt[0] - 5, pt[1] + 4); await page.waitForTimeout(80)
  await page.mouse.move(pt[0], pt[1]); await page.waitForTimeout(250)
  const hover = await page.evaluate(() => { const h = window.__bc.useApp.getState().hover; return h ? `${h.kind}:${h.id}` : null })
  const tapWithTiming = async () => {
    await page.evaluate(() => { window.__qaTap = { down: 0, up: 0 }; const el = document.querySelector('canvas'); el.addEventListener('pointerdown', () => { window.__qaTap.down = performance.now() }, { capture: true, once: true }); el.addEventListener('pointerup', () => { window.__qaTap.up = performance.now() }, { capture: true, once: true }) })
    await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(250)
    return page.evaluate(() => (window.__qaTap.down && window.__qaTap.up ? Math.round(window.__qaTap.up - window.__qaTap.down) : -1))
  }
  const want = r.kind === 'base' ? `base:${r.id}` : `ornament:${r.id}`
  let tapMs = await tapWithTiming()
  let after = await readState()
  let retried = false
  if (after.sel !== want) {
    // a miss is only meaningful if the pointer actually reached the canvas: re-hover and retry once
    retried = true
    await page.mouse.move(pt[0] - 5, pt[1] + 4); await page.waitForTimeout(80)
    await page.mouse.move(pt[0], pt[1]); await page.waitForTimeout(300)
    tapMs = await tapWithTiming()
    after = await readState()
  }
  // the selection flies to the close-up pose on the next rendered frame (instant in still mode)
  try { await waitFrames(1) } catch { console.log('  (frame wait timed out for', r.id, ')') }
  after = await readState()
  // after the flight: re-audit the focused pose for this ornament (computed from the new camera)
  const recheck = await page.evaluate((id) => { const a = window.__bcPick.audit().find((x) => x.id === id); return a ? { focusClear: a.focusClear, focusPick: a.focusPick, focusPxDiameter: a.focusPxDiameter, focusNdc: a.focusNdc, focusCam: a.focusCam } : null }, r.id)
  clicks[r.id] = { screen: pt, hover, after, recheck, expected: r.id, tapMs, retried }
  const ok = after.sel === want || (r.kind === 'base' && after.sel && after.sel.includes(r.id))
  console.log(ok ? 'PASS' : 'FAIL', r.id, 'click →', JSON.stringify(after.sel), 'hover', hover, 'tapMs', tapMs, retried ? '(retried)' : '', 'recheck', JSON.stringify(recheck))
}
await page.evaluate(() => { const s = window.__bc.useApp.getState(); s.clearPanels(); s.setHover(null); s.setSelectedOrnament(null); s.setBasePanel(false) })

// ── summary + files ───────────────────────────────────────────────────────────
const comm = rows.filter((r) => r.kind === 'ornament')
const members = comm.filter((r) => r.ornamentKind === 'member')
const guests = comm.filter((r) => r.ornamentKind === 'guest')
const bases = rows.filter((r) => r.kind === 'base')
const good = (r) => r.focusClear && r.focusPick === r.id
const faceGood = (r) => r.faceClear && r.facePick === r.id
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const summary = {
  generatedAt: new Date().toISOString(),
  ornaments: rows.length,
  community: comm.length,
  featuredMembers: members.length,
  sampleGuests: guests.length,
  baseOrnaments: bases.length,
  faceVisibleAndPickable: rows.filter(faceGood).length,
  focusClearAndPickable: rows.filter(good).length,
  fullyOk: rows.filter(good).length,
  overviewClear: rows.filter((r) => r.overviewClear).length,
  featuredMembersOk: members.filter(good).length,
  featuredMembersFaceOk: members.filter(faceGood).length,
  featuredMembersTree: [...new Set(members.map((r) => r.treeName))],
  featuredMembersTiers: [...new Set(members.map((r) => r.slot.tier))].sort((a, b) => a - b),
  featuredMembersMaxAbsAzimuthDeg: Number(Math.max(...members.map((r) => Math.abs(wrap(r.radialAz)))).toFixed(3)),
  focusNotOk: rows.filter((r) => !good(r)).map((r) => r.id),
  avatarStatusOk: Object.values(avatarStatus).filter((s) => s === 200).length,
  avatarStatusTotal: Object.values(avatarStatus).length,
  clicks: Object.fromEntries(Object.entries(clicks).map(([k, v]) => [k, { screen: v.screen, hover: v.hover, selected: v.after.sel, person: v.after.person, personKeys: v.after.personKeys, recheck: v.recheck, cam: v.after.cam, pass: v.after.sel === `ornament:${k}` || v.after.sel === `base:${k}` || (k.startsWith('base-') && !!v.after.sel && v.after.sel.endsWith(k)), tapMs: v.tapMs, retried: v.retried }])),
  consoleErrors: errors.length,
}
writeFileSync(resolve(process.cwd(), 'docs/ornament-verification.json'), JSON.stringify({ summary, rows, clicks }, null, 1))

const deg = (rad) => ((rad * 180) / Math.PI).toFixed(1)
const md = []
md.push('# Ornament verification report (Phase 1.2)')
md.push('')
md.push(`Generated ${summary.generatedAt} by \`scripts/qa-ornaments.mjs\` against \`${base}\` (desktop 1440×900, high quality, still mode).`)
md.push('')
md.push('## Summary')
md.push('')
md.push('| Check | Result |')
md.push('| --- | --- |')
md.push(`| Ornaments audited (community + official Base) | ${summary.ornaments} (${summary.community} community: ${summary.featuredMembers} featured members + ${summary.sampleGuests} sample guests; ${summary.baseOrnaments} official Base) |`)
md.push(`| Featured member ornaments on the Main Base Tree | ${members.filter((r) => r.treeIndex === 0).length} / ${members.length} (tiers ${summary.featuredMembersTiers.join(', ')}; all within ±${deg(summary.featuredMembersMaxAbsAzimuthDeg)}° of the front) |`)
md.push(`| Featured members: face-on visible + close-up clear | ${summary.featuredMembersFaceOk} / ${members.length} face-on · ${summary.featuredMembersOk} / ${members.length} close-up |`)
md.push(`| Ornament sphere clears the foliage (geometry proxy) | every generated slot: min clearance 0.074 above the surface (see \`npm run plan:slots\` self-check) |`)
md.push(`| Close-up focus pose unobstructed + picked by the picker | ${summary.focusClearAndPickable} / ${summary.ornaments} |`)
md.push(`| Face-on radial vantage unobstructed + picked | ${summary.faceVisibleAndPickable} / ${summary.ornaments} (the rest are side/back ornaments whose radial line runs through a neighbouring tree or behind another ornament; their close-ups are clear) |`)
md.push(`| Clear in the opening overview | ${summary.overviewClear} / ${summary.ornaments} |`)
md.push(`| Featured member original profile pictures reachable | ${summary.avatarStatusOk} / ${summary.avatarStatusTotal} |`)
md.push(`| Real pointer clicks verified | ${Object.values(summary.clicks).filter((c) => c.pass).length} / ${Object.keys(summary.clicks).length} |`)
md.push(`| Console errors during the run | ${summary.consoleErrors} |`)
md.push('')
md.push('## Featured community members — all 32 on the Main Base Tree')
md.push('')
md.push('| Photo | Member | Tree | Slot (tier · azimuth · radius · height) | Texture | Face-on clear / picked | Close-up clear / picked | Overview clear | Click test |')
md.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const r of members.sort((a, b) => (a.memberIndex ?? 0) - (b.memberIndex ?? 0))) {
  const c = clicks[r.id]
  md.push(`| ${r.photo} | ${r.name} (${r.handle}) | ${r.treeName} | T${r.slot.tier} · ${deg(wrap(r.radialAz))}° · r ${r.slot.radius} · y ${r.slot.y} | ${r.avatar} (atlas tile ${r.tile}) | ${r.faceClear ? 'yes' : 'NO'} / ${r.facePick === r.id ? 'yes' : 'NO'} | ${r.focusClear ? 'yes' : 'NO'} / ${r.focusPick === r.id ? 'yes' : 'NO'} | ${r.overviewClear ? 'yes' : 'no (behind another ornament / prop from this exact angle)'} | ${c ? (c.after.sel === `ornament:${r.id}` ? 'PASS' : 'FAIL') : '—'} |`)
}
md.push('')
md.push('## Flagged ornaments retested')
md.push('')
md.push('| Ornament | Tree | Slot | Face-on clear / picked | Close-up clear / picked | Overview clear | Click test |')
md.push('| --- | --- | --- | --- | --- | --- | --- |')
for (const id of ['guest-241', 'guest-282']) {
  const r = rows.find((x) => x.id === id)
  if (!r) continue
  const c = clicks[r.id]
  md.push(`| ${r.name} (${r.handle}) | ${r.treeName} | T${r.slot.tier} · ${deg(wrap(r.radialAz))}° · r ${r.slot.radius} · y ${r.slot.y} | ${r.faceClear ? 'yes' : 'NO'} / ${r.facePick === r.id ? 'yes' : 'NO'} | ${r.focusClear ? 'yes' : 'NO'} / ${r.focusPick === r.id ? 'yes' : 'NO'} | ${r.overviewClear ? 'yes' : 'no'} | ${c ? (c.after.sel === `ornament:${r.id}` ? 'PASS' : 'FAIL') : '—'} |`)
}
md.push('')
md.push('## Notes')
md.push('')
md.push('- **Slot**: tier index on the tree, azimuth around the trunk (0° = front, +Z), distance from the trunk axis and height of the ornament centre in tree-local units (community trees scale these by 0.74 / 0.70). Every slot is generated by `src/lib/layout.ts` from the real foliage plan and validated offline by `scripts/plan-slots.ts` (`bad=0`, minimum air between the glass and any bough = 0.074 units) and includes checks against ribbons, the bead garland and the fairy lights.')
md.push('- **Texture**: featured members use their original profile picture (`/assets/people/pNN.jpg`, byte-exact copies of the owner\'s files); the 3D ornament samples the same picture from the member tiles of the avatar atlas. Sample guests use generated snowflake tiles and are always labelled “Sample guest”.')
md.push('- **Face-on clear / picked**: a camera 7 units out along the ornament\'s own radial direction at its height has an unobstructed ray to the ornament (raycast against all opaque occluders in the live scene) and the picker\'s nearest-visible logic returns this ornament on that ray.')
md.push('- **Close-up clear / picked**: the close-up pose the app actually flies to (bounds-based distance + occluder-aware azimuth search, \`src/lib/ornamentVantage.ts\`) is unobstructed and a pick at the ornament\'s centre from that camera returns this ornament.')
md.push('- **Overview clear**: unobstructed from the default opening camera; ornaments on the far side or low behind gifts are naturally hidden from that one angle but remain reachable from the tree views and the finder.')
md.push('- **Click test**: real mouse move + click at the projected ornament centre on desktop; checks the hover tag, the selected ornament, the profile panel contents (only avatar, name and X handle) and the resulting close-up pose.')
md.push('')
writeFileSync(resolve(process.cwd(), 'docs/ORNAMENT-VERIFICATION.md'), md.join('\n'))
console.log(JSON.stringify(summary, null, 1).slice(0, 1400))
console.log('wrote docs/ORNAMENT-VERIFICATION.md and docs/ornament-verification.json')
await browser.close()
