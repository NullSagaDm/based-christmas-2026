// Ornament close-up camera (Phase 1.2).
//
// The Phase 1.1 close-up simply backed the camera away along the current viewing
// direction: ornaments on the side or back of a tree stayed hidden behind boughs,
// and the subject often landed under the right-hand info panel. The close-up is
// now derived from the ornament's bounds and a visibility search:
//   • distance from the ornament radius and the viewport (portrait phones back off),
//   • azimuth chosen among candidates — straight out from the tree axis (face-on to
//     the profile picture) plus a few swings and the current view — each tested with
//     a raycast against the real opaque occluders, against the other ornaments, and
//     against the trees' foliage volumes (the camera never parks inside a tree),
//   • the subject is framed to the LEFT of centre on desktop so the profile panel
//     never covers the profile picture.

import * as THREE from 'three'
import { focusPose, type CamPose } from './anchors'
import { TREES } from '../data/trees'
import { TREE, envelopeRadiusAt } from './tree'
import { BASE_ITEMS, COMMUNITY_ITEMS, userOrnamentItems } from '../scene/ornamentModel'
import { useApp } from '../state/store'

const raycaster = new THREE.Raycaster()
const oc = new THREE.Vector3()
const tmpCam = new THREE.Vector3()
const tmpPoint = new THREE.Vector3()
const tmpDir = new THREE.Vector3()

function collectOccluders(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  root.traverse((o) => {
    if (o.userData && o.userData.occluder) out.push(o)
  })
  return out
}

/** True when a camera at (x, y, z) would sit inside the foliage volume of any tree. */
function insideTreeHull(x: number, y: number, z: number): boolean {
  for (const t of TREES) {
    const s = t.scale
    if (y < 0.25 || y > TREE.starY * s + 0.5) continue
    const r = 1.22 * envelopeRadiusAt(Math.min(TREE.starY, y / s)) * s + 0.35
    if (Math.hypot(x - t.position[0], z - t.position[2]) < r) return true
  }
  return false
}

function raySphere(origin: THREE.Vector3, dir: THREE.Vector3, center: THREE.Vector3, radius: number): number | null {
  oc.subVectors(center, origin)
  const tca = oc.dot(dir)
  if (tca < 0) return null
  const d2 = oc.lengthSq() - tca * tca
  const r2 = radius * radius
  if (d2 > r2) return null
  const thc = Math.sqrt(r2 - d2)
  const t = tca - thc
  return t >= 0 ? t : tca + thc
}

/** Close-up distance for an ornament of the given radius in the given viewport. */
export function ornamentFocusDistance(radius: number, viewW: number, viewH: number): number {
  const aspect = viewW / Math.max(1, viewH)
  const narrow = aspect < 0.86
  return Math.max(narrow ? 4.0 : 2.5, radius * (narrow ? 20 : 8.6))
}

export interface VantageRequest {
  /** Ornament id (community / base / preview) so the search can ignore the ornament itself. */
  id: string
  position: [number, number, number]
  radius: number
  /** The ornament's own azimuth around its tree axis (0 = +Z). */
  radialAz: number
  /** Azimuth of the camera relative to the ornament right now. */
  currentAz: number
  dist: number
  scene: THREE.Object3D
  camera: THREE.Camera
}

/**
 * Pick the close-up azimuth around an ornament. Clear views win; among clear views the
 * one facing the ornament's profile picture (radial direction) wins. A view is clear when
 * no opaque occluder and no other ornament sits in front of the ornament's visible
 * surface along the camera→ornament ray, and the camera itself is outside every tree.
 */
export function chooseOrnamentVantage(o: VantageRequest): number {
  const [px, py, pz] = o.position
  const camY = Math.max(py + 1.15, py + o.dist * 0.22, 2.2)
  const curAz = o.currentAz
  const radAz = o.radialAz
  const cands = [radAz, radAz + 0.25, radAz - 0.25, radAz + 0.5, radAz - 0.5, curAz, curAz + 0.3, curAz - 0.3, curAz + 0.6, curAz - 0.6, radAz + 0.8, radAz - 0.8, curAz + 0.95, curAz - 0.95]
  const occluders = collectOccluders(o.scene)
  tmpPoint.set(px, py, pz)
  const surface = o.radius * 0.85
  let bestAz = curAz
  let bestScore = Infinity
  for (const a of cands) {
    tmpCam.set(px + Math.sin(a) * o.dist, camY, pz + Math.cos(a) * o.dist)
    if (insideTreeHull(tmpCam.x, camY, tmpCam.z)) continue // never park the camera inside a tree
    tmpDir.subVectors(tmpPoint, tmpCam)
    const d = tmpDir.length()
    tmpDir.multiplyScalar(1 / d)
    raycaster.set(tmpCam, tmpDir)
    raycaster.camera = o.camera
    raycaster.far = d + 1
    const hits = raycaster.intersectObjects(occluders, false)
    raycaster.far = Infinity
    // distance in front of the ornament's visible surface of the nearest occluder (negative / none = clear view)
    let clearance = hits.length && hits[0].distance < d ? hits[0].distance - (d - surface) : -99
    // another ornament hanging between the camera and this one also blocks the view
    if (clearance < -90 || clearance > -0.04) {
      for (const c of COMMUNITY_ITEMS) {
        if (c.o.id === o.id) continue
        const h = raySphere(tmpCam, tmpDir, c.position, c.radius + 0.1)
        if (h !== null && h < d - surface) clearance = clearance < -90 ? h - (d - surface) : Math.max(clearance, h - (d - surface))
      }
      // persisted community-member ornaments also count as occluders
      for (const c of userOrnamentItems(useApp.getState().communityOrnaments)) {
        if (c.o.id === o.id) continue
        const h = raySphere(tmpCam, tmpDir, c.position, c.radius + 0.1)
        if (h !== null && h < d - surface) clearance = clearance < -90 ? h - (d - surface) : Math.max(clearance, h - (d - surface))
      }
      for (const b of BASE_ITEMS) {
        if (b.id === o.id) continue
        const h = raySphere(tmpCam, tmpDir, b.position, b.radius + 0.1)
        if (h !== null && h < d - surface) clearance = clearance < -90 ? h - (d - surface) : Math.max(clearance, h - (d - surface))
      }
    }
    // face-on views (straight out from the tree axis) show the whole profile picture; among
    // equally clear views prefer the one closest to the ornament's own facing direction
    const off = Math.abs(Math.atan2(Math.sin(a - radAz), Math.cos(a - radAz)))
    const score = (clearance > -0.04 ? 0 : 10 + clearance * 10) + off * 1.1 + Math.abs(a - curAz) * 0.04
    if (score < bestScore) { bestScore = score; bestAz = a }
  }
  return bestAz
}

/** Full close-up pose for an ornament: bounds-based distance, occluder-aware azimuth, panel-safe framing. */
export function ornamentCloseUpPose(args: {
  id: string
  position: [number, number, number]
  radius: number
  radialAz: number
  camera: THREE.Camera
  scene: THREE.Object3D
  viewW: number
  viewH: number
}): CamPose {
  const [px, py, pz] = args.position
  const aspect = args.viewW / Math.max(1, args.viewH)
  const narrow = aspect < 0.86
  const dist = ornamentFocusDistance(args.radius, args.viewW, args.viewH)
  const cam = args.camera.position
  const curAz = Math.atan2(cam.x - px, cam.z - pz)
  const az = chooseOrnamentVantage({ id: args.id, position: args.position, radius: args.radius, radialAz: args.radialAz, currentAz: curAz, dist, scene: args.scene, camera: args.camera })
  const sideShift = narrow ? 0 : dist * 0.24
  const lift = narrow ? -dist * 0.18 : 0
  const ref: [number, number, number] = [px + Math.sin(az) * 10, py, pz + Math.cos(az) * 10]
  return focusPose(args.position, ref, dist, lift, sideShift)
}
