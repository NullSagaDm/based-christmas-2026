// Collision-aware camera framing for characters (Phase 1.2).
//
// Frames the complete silhouette (horns, hats, feet) and then searches for a viewing direction
// around the character where nothing solid stands between the camera and the character: other
// characters, tree foliage, gifts, cottages, Santa's sleigh, lamps, the mailbox. The candidate
// closest to the preferred (front, +Z) direction wins; if every direction is blocked the one with
// the largest clearance is used.
import * as THREE from 'three'
import { focusPose, type CamPose } from './anchors'

const raycaster = new THREE.Raycaster()
const _cam = new THREE.Vector3()
const _tgt = new THREE.Vector3()
const _dir = new THREE.Vector3()

function isSolid(object: THREE.Object3D): boolean {
  const mesh = object as THREE.Mesh
  if (!(mesh as THREE.Mesh).isMesh) return false
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined
  if (!mat) return false
  if (object.userData && object.userData.noOccluder) return false
  if (mat.blending === THREE.AdditiveBlending) return false
  if (mat.side === THREE.BackSide) return false
  if (mat.transparent && !mat.depthWrite) return false
  if ((object as THREE.InstancedMesh).isInstancedMesh && object.name === 'snowfall') return false
  return true
}

export interface CharacterViewOptions {
  /** the character's own root (its meshes never count as occluders) */
  self: THREE.Object3D | null
  scene: THREE.Object3D
  camera: THREE.PerspectiveCamera
  /** ground position (x, z) */
  x: number
  z: number
  /** silhouette height and width in world units */
  height: number
  width: number
  /** viewport size in css px */
  viewW: number
  viewH: number
  /** preferred viewing azimuth in radians (0 = camera straight on the +Z side) */
  referenceAz?: number
}

/** Returns a framing pose for a character standing at (x, z). */
export function characterFocusPose(o: CharacterViewOptions): CamPose {
  const { x, z, height: H, width: W, viewW, viewH, scene, camera, self } = o
  const vfov = THREE.MathUtils.degToRad(camera.fov ?? 40)
  const aspect = viewW / Math.max(1, viewH)
  const mobile = aspect < 0.8
  const hHalf = Math.atan(Math.tan(vfov / 2) * aspect)
  const marginY = 0.68
  const marginX = 0.42
  // desktop: keep the figure clear of the right-hand profile panel (≈ 400 px), frame it in the rest
  const usableW = mobile ? 1 : Math.max(0.55, (viewW - 430) / viewW)
  const distV = (H * 0.5 + marginY) / Math.tan(vfov / 2)
  const distH = (W * 0.5 + marginX) / (Math.tan(hHalf) * usableW)
  const dist = Math.max(distV, distH, 2.8)
  const sideShift = mobile ? 0 : dist * 0.17 * ((1 - usableW) / 0.3)
  const lift = mobile ? -dist * 0.2 : 0

  const target = new THREE.Vector3(x, H * 0.5 + 0.05, z)
  const refAz = o.referenceAz ?? 0
  const offsets = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.45, -2.45, Math.PI]
  let best = { az: refAz, clearance: -Infinity }
  let found = false
  raycaster.far = 60
  raycaster.camera = camera // required when the scene graph contains Sprites (holograms / rings)
  for (const off of offsets) {
    const az = refAz + off
    _cam.set(x + Math.sin(az) * dist, Math.max(target.y + 1.1, target.y + dist * 0.12, 1.9), z + Math.cos(az) * dist)
    _dir.subVectors(target, _cam)
    const d = _dir.length()
    _dir.multiplyScalar(1 / d)
    raycaster.set(_cam, _dir)
    raycaster.far = d + 2
    const hits = raycaster.intersectObjects(scene.children, true)
    let clearance = d
    for (const h of hits) {
      if (!isSolid(h.object)) continue
      let p: THREE.Object3D | null = h.object
      let own = false
      while (p) {
        if (p === self) {
          own = true
          break
        }
        p = p.parent
      }
      if (own) continue
      if (h.distance < clearance) clearance = h.distance
      break
    }
    const clear = clearance - (d - 0.45) // ≥ 0 means nothing stood in front of the figure
    if (clear >= 0) {
      best = { az, clearance: clear }
      found = true
      break
    }
    if (clear > best.clearance) best = { az, clearance: clear }
  }
  void found
  const az = best.az
  const ref: [number, number, number] = [x + Math.sin(az) * 10, 0, z + Math.cos(az) * 10]
  return focusPose([x, target.y, z], ref, dist, lift, sideShift)
}
