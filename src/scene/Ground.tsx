import { useMemo } from 'react'
import * as THREE from 'three'
import { Sparkles } from '@react-three/drei'
import { MeshBuilder, G } from '../lib/geo'
import { ANCHORS } from '../lib/anchors'
import { smoothstep, rngFor } from '../lib/rng'
import { snowRollY, snowSurfaceY } from '../lib/terrain'
import { footprintTexture, sleighTrackTexture, snowPathTexture } from '../lib/textures'
import { PATHS, distToPath } from '../lib/villageLayout'
import { PLACEMENTS } from '../data/characterPlacements'
import { useApp } from '../state/store'
import { ACTIVE_TREES } from '../data/registry'

// Non-uniform ground grid: fine cells across the clearing so the gentle snow rolls read clearly,
// coarse cells toward the horizon where the hills take over. (Built by hand — PlaneGeometry is uniform.)
function buildGroundGeometry(): THREE.BufferGeometry {
  const FAR = 150
  const FINE = 0.75
  const COARSE = 5
  const FX0 = -27, FX1 = 27, FZ0 = -21, FZ1 = 36
  const axis = (lo: number, hi: number) => {
    const out: number[] = []
    for (let v = -FAR; v < lo - 1e-6; v += COARSE) out.push(v)
    for (let v = lo; v <= hi + 1e-6; v += FINE) out.push(v)
    for (let v = hi + COARSE; v < FAR; v += COARSE) out.push(v)
    out.push(FAR)
    return out
  }
  const xs = axis(FX0, FX1)
  const zs = axis(FZ0, FZ1)
  const nx = xs.length
  const nz = zs.length
  const positions = new Float32Array(nx * nz * 3)
  const colors = new Float32Array(nx * nz * 3)
  const indices = new Uint32Array((nx - 1) * (nz - 1) * 6)
  // snow palette: warm, slightly dimmed snow in the golden clearing → cool blue snow in the forest,
  // so the local warm pools read as colour instead of blowing out to white
  const warm = new THREE.Color('#e3d2b6')
  const near = new THREE.Color('#c8c8d8')
  const mid = new THREE.Color('#98a8d2')
  const far = new THREE.Color('#7088c4')
  const hollowTint = new THREE.Color('#b2b4cf')
  const crestTint = new THREE.Color('#f5ead6')
  const c = new THREE.Color()
  const k = (j: number, i: number) => j * nx + i
  let t = 0
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = xs[i]
      const z = zs[j]
      const idx = k(j, i)
      positions[idx * 3] = x
      positions[idx * 3 + 1] = snowSurfaceY(x, z)
      positions[idx * 3 + 2] = z
      // the warm village clearing (an ellipse covering the trees, paths, gate, stall and campfire)
      // fades out to the cool blue snow of the forest and hills beyond it
      const rv = Math.hypot(x / 24, (z - 10) / 22) * 24
      c.copy(warm).lerp(near, smoothstep(22, 34, rv)).lerp(mid, smoothstep(34, 50, rv)).lerp(far, smoothstep(50, 110, rv))
      // hollows of the gentle rolls read a little cooler and darker, crests a touch brighter
      const roll = snowRollY(x, z)
      const strength = 1 - smoothstep(32, 50, rv)
      if (strength > 0) {
        c.lerp(hollowTint, 0.3 * strength * smoothstep(0.015, 0.075, -roll))
        c.lerp(crestTint, 0.16 * strength * smoothstep(0.02, 0.08, roll))
      }
      colors[idx * 3] = c.r
      colors[idx * 3 + 1] = c.g
      colors[idx * 3 + 2] = c.b
    }
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = k(j, i), b = a + 1, d = a + nx, e = d + 1
      indices[t++] = a; indices[t++] = d; indices[t++] = b
      indices[t++] = b; indices[t++] = d; indices[t++] = e
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.setIndex(new THREE.BufferAttribute(indices, 1))
  g.computeVertexNormals()
  return g
}

// A natural trodden-snow strip: uneven width, soft wobbly edges (alpha comes from snowPathTexture),
// draped over the rolling snow surface.
function ribbonGeometry(points: Array<[number, number]>, width: number, clearance = 0.045): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const N = 96
  const length = curve.getLength()
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  for (let i = 0; i <= N; i++) {
    const u = i / N
    curve.getPointAt(u, p)
    curve.getTangentAt(u, t)
    const nx = -t.z
    const nz = t.x
    const len = Math.hypot(nx, nz) || 1
    const edge = Math.min(1, Math.min(u, 1 - u) * 8)
    const wob =
      0.18 * Math.sin(u * Math.PI * 5 + 0.7) +
      0.11 * Math.sin(u * Math.PI * 13 + 2.1) +
      0.06 * Math.sin(u * Math.PI * 29 + 0.3)
    const w = width * 0.5 * (0.62 + 0.38 * edge) * (1 + wob * edge)
    const xl = p.x + (nx / len) * w, zl = p.z + (nz / len) * w
    const xr = p.x - (nx / len) * w, zr = p.z - (nz / len) * w
    positions.push(xl, snowSurfaceY(xl, zl) + clearance, zl)
    positions.push(xr, snowSurfaceY(xr, zr) + clearance, zr)
    normals.push(0, 1, 0, 0, 1, 0)
    const tu = (u * length) / 5
    uvs.push(tu, 1, tu, 0)
    if (i < N) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) // counter-clockwise from above (visible from the cameras)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  return g
}

// A winding approach path with branches to the sleigh and the mailbox.
const PATH_MAIN: Array<[number, number]> = [
  [4.35, 28.3], [3.85, 26.9], [3.35, 25.55], [2.6, 23.5], [1.4, 20.2], [0.2, 17.4], [-0.4, 14.8], [-1.2, 12.3], [-2.4, 10.1], [-1.6, 8.3], [-0.4, 7.4],
]
const PATH_MAILBOX: Array<[number, number]> = [
  [-0.4, 14.8], [1.3, 15.2], [3.0, 15.5], [4.6, 15.9], [5.9, 16.5], [7.5, 16.65], [9.0, 16.6], [9.5, 16.0],
  [9.45, 15.1], [9.8, 14.35], [10.4, 13.85], [11.3, 13.6], [12.1, 13.35], [12.7, 12.85], [13.2, 12.5],
]
const PATH_SLEIGH: Array<[number, number]> = [
  [-1.2, 12.3], [0.6, 11.8], [2.2, 11.65], [3.6, 11.9],
]

// Santa's sleigh runner track: a single line of travel from the open snow field in the front-right,
// crossing the mailbox branch, curving past the lamp and the WISHES signpost and running straight
// under the sleigh along its runners (runners sit ±0.585 either side of this line at the sleigh).
const TRACK_SLEIGH: Array<[number, number]> = [
  [15.8, 25.4], [14.9, 24.0], [14.4, 22.3], [14.3, 20.8], [14.15, 19.3], [14.0, 18.0], [13.3, 17.25],
  [11.8, 17.35], [10.2, 17.45], [8.8, 17.4], [7.6, 17.05], [6.4, 16.5], [5.5, 15.8], [5.0, 15.0],
  [4.78, 14.5], [4.67, 14.25], [4.14, 13.81], [3.19, 13.01],
]
const TRACK_GAP = 0.585

// Two parallel runner grooves: narrow strips that follow the snow surface, with a little wander so
// they do not look ruler-straight.
function trackGeometry(points: Array<[number, number]>, halfGap: number, width: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const N = 120
  const length = curve.getLength()
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  for (const side of [-1, 1]) {
    const base = positions.length / 3
    for (let i = 0; i <= N; i++) {
      const u = i / N
      curve.getPointAt(u, p)
      curve.getTangentAt(u, t)
      const l = Math.hypot(t.x, t.z) || 1
      const nx = -t.z / l
      const nz = t.x / l
      const edge = Math.min(1, Math.min(u, 1 - u) * 6)
      const wander = (0.035 * Math.sin(u * Math.PI * 9 + 1.1) + 0.02 * Math.sin(u * Math.PI * 23 + 0.4)) * edge
      const w = width * 0.5 * (0.85 + 0.15 * edge) * (1 + 0.1 * Math.sin(u * Math.PI * 17 + side))
      const off = side * halfGap + wander
      const cx = p.x + nx * off
      const cz = p.z + nz * off
      for (const k of [1, -1]) {
        const x = cx + nx * w * k
        const z = cz + nz * w * k
        positions.push(x, snowSurfaceY(x, z) + 0.05, z)
      }
      normals.push(0, 1, 0, 0, 1, 0)
      const tu = (u * length) / 3.2
      uvs.push(tu, 1, tu, 0)
      if (i < N) {
        const a = base + i * 2
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) // counter-clockwise from above (visible from the cameras)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  return g
}

// Footprint trails: the three paths plus short wanderings to the snowman, the cottages,
// Santa, the mailbox and the benches / gift piles in the open snow.
const FOOT_TRAILS: Array<{ pts: Array<[number, number]>; stride?: number }> = [
  { pts: PATH_MAIN, stride: 0.66 },
  { pts: PATH_MAILBOX, stride: 0.62 },
  { pts: PATH_SLEIGH, stride: 0.6 },
  { pts: [[-0.9, 13.4], [-2.6, 13.6], [-4.05, 13.95]] },
  { pts: [[-0.4, 14.8], [-3.5, 13.2], [-7.2, 11.4], [-10.6, 10.2], [-13.0, 9.65]] },
  { pts: [[9.5, 15.1], [10.3, 12.9], [11.4, 10.9], [12.6, 9.3]] },
  { pts: [[3.6, 11.9], [4.6, 12.6], [5.4, 12.95]] },
  { pts: [[13.2, 12.5], [14.1, 12.35]] },
  { pts: [[22.6, 23.8], [21.0, 22.6], [19.9, 21.9]] },
  { pts: [[-22.4, 23.6], [-21.0, 21.6], [-19.9, 20.1]] },
  { pts: [[-22.5, 17.5], [-20.8, 16.5], [-19.3, 15.7]] },
  { pts: [[22.6, 17.6], [20.6, 16.9], [18.9, 16.0]] },
  { pts: [[16.3, 23.6], [16.5, 22.4]] },
  { pts: [[20.9, 23.4], [19.6, 23.1], [18.5, 22.6], [17.75, 22.15]] },
  { pts: [[-19.7, 24.4], [-18.3, 24.15], [-17.2, 23.85], [-16.5, 23.5]] },
  // new trails: through the entrance gate to the market stall and to the campfire circle
  { pts: [[3.3, 25.9], [0.0, 26.3], [-3.5, 26.5], [-6.5, 26.65], [-8.7, 26.8]], stride: 0.62 },
  { pts: [[4.1, 26.0], [7.5, 26.15], [11.0, 26.2], [14.5, 26.25], [17.5, 26.25]], stride: 0.62 },
]

const FENCE_RUNS: Array<[[number, number], [number, number]]> = [
  [[-11.8, 15.8], [-20.6, 11.2]],
  [[12.6, 16.0], [21.6, 11.4]],
  [[-22.8, 9.2], [-25.6, 1.6]],
  [[23.6, 9.4], [26.4, 2.2]],
]

const CHAR_SPOTS: Array<[number, number]> = Object.values(PLACEMENTS).map((p) => [p.position[0], p.position[2]])
function nearCharacter(x: number, z: number, dist: number): boolean {
  for (const [cx, cz] of CHAR_SPOTS) if (Math.hypot(x - cx, z - cz) < dist) return true
  return false
}
function pathEdgeDistance(x: number, z: number): number {
  let best = Infinity
  for (const p of PATHS) best = Math.min(best, distToPath(x, z, p) - p.half)
  return best
}

const moundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.12 })

export function Ground() {
  const quality = useApp((s) => s.quality)
  const groundGeo = useMemo(buildGroundGeometry, [])
  const moundGeo = useMemo(() => {
    const mb = new MeshBuilder()
    const rng = rngFor('snow-piles-v2')
    // a soft little snow pile whose foot sinks into the ground and whose crown rises gently above it
    const pile = (x: number, z: number, r: number, color = '#e2e9f5') => {
      const flat = 0.42 + rng() * 0.12
      const vr = r * flat
      mb.add(G.sphere(r, 12, 7), color, {
        pos: [x, snowSurfaceY(x, z) - 0.03 + vr * 0.6, z],
        scale: [1.22 + rng() * 0.24, flat, 0.9 + rng() * 0.2],
        rot: [0, rng() * Math.PI, 0],
      })
    }
    mb.add(G.sphere(8.0, 30, 14), '#cfd2da', { pos: [0, -0.58, 0], scale: [1, 0.15, 1] })
    for (const t of ACTIVE_TREES) {
      if (t.main) continue
      mb.add(G.sphere(8.0 * t.scale, 24, 12), '#cbd2e2', { pos: [t.position[0], -0.5 * t.scale, t.position[2]], scale: [1, 0.15, 1] })
    }
    mb.add(G.sphere(1.9, 16, 8), '#dcdcea', { pos: [ANCHORS.mailbox.pos[0], -0.25, ANCHORS.mailbox.pos[2]], scale: [1, 0.26, 1] })
    mb.add(G.sphere(2.0, 16, 8), '#dcdcea', { pos: [ANCHORS.snowman.pos[0], -0.26, ANCHORS.snowman.pos[2]], scale: [1, 0.28, 1] })
    mb.add(G.sphere(4.0, 20, 10), '#dedbe2', { pos: [ANCHORS.santa.pos[0], -0.3, ANCHORS.santa.pos[2] + 1.6], scale: [1, 0.14, 1] })
    for (const c of ANCHORS.cottages) mb.add(G.sphere(3.6, 18, 9), '#dedadf', { pos: [c.pos[0], -0.32, c.pos[2]], scale: [1, 0.18, 1] })

    // ── small snow piles banked against the fences (sparse, alternating sides) ──
    for (const [[x0, z0], [x1, z1]] of FENCE_RUNS) {
      const len = Math.hypot(x1 - x0, z1 - z0)
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len
      const px = -uz, pz = ux
      let s = 0.4 + rng() * 0.5
      let side = rng() < 0.5 ? 1 : -1
      while (s < len - 0.3) {
        const off = side * (0.16 + rng() * 0.14)
        const x = x0 + ux * s + px * off
        const z = z0 + uz * s + pz * off
        if (!nearCharacter(x, z, 0.8)) pile(x, z, 0.28 + rng() * 0.14, rng() < 0.3 ? '#d7deed' : '#e2e9f5')
        s += 0.8 + rng() * 0.65
        if (rng() < 0.6) side = -side
      }
    }

    // ── snow banked against cottage walls and corners ──
    const W2 = 3.8 / 2, D2 = 3.1 / 2
    const wallPiles: Array<[number, number, number]> = [
      [-(W2 + 0.2), -0.75, 0.42], [-(W2 + 0.16), 0.55, 0.33], [W2 + 0.2, -0.45, 0.37], [W2 + 0.16, 0.85, 0.43],
      [-0.95, -(D2 + 0.2), 0.35], [0.35, -(D2 + 0.22), 0.42], [W2 + 0.04, D2 + 0.04, 0.34], [-(W2 + 0.02), D2 + 0.02, 0.31],
    ]
    for (const c of ANCHORS.cottages) {
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw)
      for (const [lx, lz, r] of wallPiles) {
        const x = c.pos[0] + lx * cs + lz * sn
        const z = c.pos[2] - lx * sn + lz * cs
        if (!nearCharacter(x, z, 0.95)) pile(x, z, r, rng() < 0.35 ? '#d9e0ef' : '#e2e9f5')
      }
    }

    // ── low wind-blown drifts scattered across the open snow (kept clear of paths and characters) ──
    const driftSpots: Array<[number, number, number]> = [
      [-13.5, 14.8, 1.5], [14.8, 14.2, 1.6], [-20.5, 6.5, 2.0], [20.2, 5.6, 1.9], [-5.6, 17.8, 1.2], [6.2, 18.6, 1.3], [-17.4, 15.8, 1.7], [17.8, 16.4, 1.6],
      [-9.8, 21.6, 1.4], [10.6, 23.2, 1.7], [-2.6, 24.6, 1.5], [19.6, 12.4, 1.3], [-21.6, 15.4, 1.4], [0.8, -9.6, 1.8], [-12.4, -6.4, 1.6], [11.8, -7.2, 1.6],
      [3.4, 15.9, 0.9], [14.6, 25.9, 1.2], [-14.2, 20.4, 1.3], [21.6, 20.6, 1.4], [-7.8, -3.4, 1.5], [8.2, -3.8, 1.4],
    ]
    for (const [x, z, r] of driftSpots) {
      const sy = 0.14 + rng() * 0.06
      const sx = 1.35 + rng() * 0.5
      const sz = 0.85 + rng() * 0.35
      const rot = rng() * Math.PI
      const reach = Math.max(sx, sz) * r
      if (pathEdgeDistance(x, z) < reach * 0.8) continue
      if (nearCharacter(x, z, reach * 0.85)) continue
      const vr = r * sy
      mb.add(G.sphere(r, 16, 8), '#d6dcec', {
        pos: [x, snowSurfaceY(x, z) - 0.06 + vr * 0.72, z],
        scale: [sx, sy, sz],
        rot: [0, rot, 0],
      })
    }
    return mb.build()
  }, [])
  const pathsGeo = useMemo(() => {
    return [ribbonGeometry(PATH_MAIN, 1.95, 0.048), ribbonGeometry(PATH_MAILBOX, 1.45, 0.048), ribbonGeometry(PATH_SLEIGH, 1.5, 0.048)]
  }, [])
  const trackGeo = useMemo(() => trackGeometry(TRACK_SLEIGH, TRACK_GAP, 0.3), [])
  const pathMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: snowPathTexture(),
        color: '#f2e0bd',
        transparent: true,
        depthWrite: false,
        roughness: 0.96,
        metalness: 0,
        envMapIntensity: 0.15,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    [],
  )
  const trackMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: sleighTrackTexture(),
        transparent: true,
        depthWrite: false,
        roughness: 0.95,
        metalness: 0,
        envMapIntensity: 0.14,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )
  // boot prints pressed into the snow along the paths and side trails
  const prints = useMemo(() => {
    const rng = rngFor('footprints-v1')
    const out: Array<{ x: number; y: number; z: number; rot: number; s: number }> = []
    for (const trail of FOOT_TRAILS) {
      const curve = new THREE.CatmullRomCurve3(trail.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)))
      const L = curve.getLength()
      const stride = trail.stride ?? 0.62
      const n = Math.max(2, Math.round(L / stride))
      for (let i = 0; i <= n; i++) {
        const u = Math.min(1, (i + 0.3) / (n + 0.6))
        const p = curve.getPointAt(u)
        const t = curve.getTangentAt(u)
        const side = i % 2 === 0 ? 1 : -1
        const lat = side * (0.1 + rng() * 0.05)
        const x = p.x + t.z * lat
        const z = p.z - t.x * lat
        out.push({
          x,
          y: snowSurfaceY(x, z) + 0.056,
          z,
          rot: Math.atan2(t.x, t.z) + Math.PI + (rng() - 0.5) * 0.2,
          s: 0.82 + rng() * 0.22,
        })
      }
    }
    return out
  }, [])
  const printGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.2, 0.34)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const printMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: footprintTexture(),
        color: '#8d8ca6',
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    [],
  )
  return (
    <group>
      <mesh geometry={groundGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.93} metalness={0} envMapIntensity={0.16} />
      </mesh>
      <mesh geometry={moundGeo} material={moundMat} receiveShadow />
      {pathsGeo.map((g, i) => (
        <mesh key={i} geometry={g} material={pathMat} receiveShadow />
      ))}
      <mesh geometry={trackGeo} material={trackMat} renderOrder={1} receiveShadow />
      <instancedMesh
        args={[printGeo, printMat, prints.length]}
        frustumCulled={false}
        renderOrder={2}
        ref={(mesh) => {
          if (!mesh) return
          const m = new THREE.Matrix4()
          const q = new THREE.Quaternion()
          const e = new THREE.Euler()
          const p = new THREE.Vector3()
          const s = new THREE.Vector3()
          prints.forEach((pr, i) => {
            e.set(0, pr.rot, 0)
            q.setFromEuler(e)
            p.set(pr.x, pr.y, pr.z)
            s.set(pr.s, 1, pr.s)
            m.compose(p, q, s)
            mesh.setMatrixAt(i, m)
          })
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      />
      <Sparkles count={quality === 'high' ? 90 : 36} scale={[46, 1.6, 44]} position={[0, 0.7, 2]} size={quality === 'high' ? 2.6 : 3.4} speed={0.2} opacity={0.5} color="#eaf4ff" />
    </group>
  )
}
