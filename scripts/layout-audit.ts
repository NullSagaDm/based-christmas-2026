// Character / scenery collision audit (Phase 1.2).
// Validates every character placement against the village layout catalog:
//   node bundle: npx rolldown scripts/layout-audit.ts --file /tmp/layout-audit.mjs --format esm --platform node && node /tmp/layout-audit.mjs
import { PLACEMENTS } from '../src/data/characterPlacements'
import { overlapsAt, groundHeightAt, PATHS, distToPath, VILLAGE } from '../src/lib/villageLayout'
import { SPRITE_CHARACTERS, spriteAsset } from '../src/data/spriteCharacters'
import { castName } from '../src/data/cast'

interface Char { id: string; name: string; x: number; z: number; r: number; h: number; mode: string }

function footprint(id: string, scale = 1) {
  const sp = spriteAsset(id)
  if (sp) {
    const w = sp.height * (sp.trim.w / sp.trim.h)
    return { r: w * 0.5, h: sp.height, mode: 'sprite' }
  }
  const h = 2.15 * scale
  return { r: 0.36 * h, h, mode: '3d' }
}

function audit(label: string, placements: Record<string, { position: [number, number, number] }>, ids: string[]) {
  const chars: Char[] = ids.map((id) => {
    const fp = footprint(id, placements[id].scale ?? 1)
    const [x, , z] = placements[id].position
    return { id, name: castName(id), x, z, r: fp.r, h: fp.h, mode: fp.mode }
  })
  console.log(`\n=== ${label}: ${chars.length} characters ===`)
  let problems = 0
  for (const c of chars) {
    const hits = overlapsAt(c.x, c.z, c.r)
    const gh = groundHeightAt(c.x, c.z)
    const pathNear = PATHS.map((p) => ({ name: p.name, d: distToPath(c.x, c.z, p) - p.half })).sort((a, b) => a.d - b.d)[0]
    const bad = hits.length > 0 || gh > 0.02
    if (bad) {
      problems++
      console.log(`  ✗ ${c.id} (${c.name}) [${c.x.toFixed(1)}, ${c.z.toFixed(1)}] r=${c.r.toFixed(2)}: ${hits.map((h) => `${h.label} +${h.depth.toFixed(2)}`).join(', ')}${gh > 0.02 ? ` | on snow mound h=${gh.toFixed(2)}` : ''} | nearest path edge ${pathNear.name} ${pathNear.d.toFixed(2)}`)
    }
  }
  for (let i = 0; i < chars.length; i++) {
    for (let j = i + 1; j < chars.length; j++) {
      const a = chars[i], b = chars[j]
      const gap = Math.hypot(a.x - b.x, a.z - b.z) - (a.r + b.r)
      if (gap < 0.3) {
        problems++
        console.log(`  ✗ pair ${a.id}–${b.id} gap ${gap.toFixed(2)} (at ${a.x.toFixed(1)},${a.z.toFixed(1)} / ${b.x.toFixed(1)},${b.z.toFixed(1)})`)
      }
    }
  }
  console.log(problems === 0 ? `  ✓ all ${chars.length} placements clear` : `  ${problems} problem(s)`)
  return chars
}

// Every sprite of the 48-character cast must have a placement, and every placement a sprite.
const placed = Object.keys(PLACEMENTS)
const missing = SPRITE_CHARACTERS.filter((a) => !PLACEMENTS[a.id]).map((a) => a.id)
const stray = placed.filter((id) => !spriteAsset(id))
if (missing.length || stray.length) console.log(`\n✗ cast/placement mismatch — missing: ${missing.join(', ') || 'none'}; without sprite: ${stray.join(', ') || 'none'}`)
else console.log(`\n✓ cast coverage: ${placed.length}/${SPRITE_CHARACTERS.length} sprites placed (all 2.5D)`)
audit('Village characters (PLACEMENTS, 48 sprites)', PLACEMENTS as never, placed)

// occupancy grid: which spots near the main tree are free for a footprint of radius 0.62?
const free: string[] = []
for (let x = -12; x <= 12; x += 1) for (let z = 5; z <= 14; z += 1) if (overlapsAt(x, z, 0.62).length === 0) free.push(`${x},${z}`)
console.log(`\nfree 1-unit grid cells near the main tree (r=0.62): ${free.length}\n  ` + free.join('  '))
console.log(`obstacles: ${VILLAGE.circles.length} circles, ${VILLAGE.boxes.length} boxes, ${VILLAGE.segments.length} segments, ${PATHS.length} paths`)

// ASCII occupancy map (rows: z from far to near, columns: x) for quick planning
if (process.argv.includes('--map')) {
  const r = Number(process.argv[process.argv.indexOf('--map') + 1] || 0.65)
  let header = '      '
  for (let x = -22; x <= 22; x++) header += Math.abs(x) % 5 === 0 ? String(Math.abs(x) / 10 | 0) : ' '
  console.log('\n' + header)
  for (let z = 24; z >= -6; z -= 1) {
    let row = `z=${String(z).padStart(3)} `
    for (let x = -22; x <= 22; x++) {
      const h = overlapsAt(x, z, r)
      row += h.length === 0 ? '.' : h.some((v) => v.label.includes('path') || v.label.includes('branch')) ? '~' : '#'
    }
    console.log(row)
  }
}
