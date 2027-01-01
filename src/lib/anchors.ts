import type { CameraPresetId } from '../state/store'

type Vec3 = [number, number, number]
export interface CamPose {
  pos: Vec3
  target: Vec3
}

/** World anchors shared by the scene, the camera rig and interaction focus. */
export const ANCHORS = {
  tree: { pos: [0, 0, 0] as Vec3, focus: [0, 8.4, 0] as Vec3 },
  // right side of the clearing, just outside GOJO.base.eth (p13) and at the end of the mailbox branch
  mailbox: {
    pos: [15.0, 0, 12.2] as Vec3,
    yaw: -0.42,
    focus: [15.0, 1.8, 12.2] as Vec3,
    view: { pos: [19.0, 3.9, 18.6] as Vec3, target: [15.1, 1.9, 12.1] as Vec3 },
  },
  // right side of the clearing, beside suryaprakash.base.eth (p12) and Jack699.base.eth (p22).
  // `pos` is the sleigh's origin; Santa himself stands at local (-2.15, 2.25) and the
  // reindeer lead toward +z (see SantaScene.tsx / villageLayout.ts).
  santa: {
    pos: [5.1, 0, 10.85] as Vec3,
    yaw: 0.45,
    focus: [4.2, 2.1, 13.0] as Vec3,
    view: { pos: [12.0, 6.4, 23.0] as Vec3, target: [5.3, 1.9, 12.8] as Vec3 },
  },
  snowman: { pos: [-4.6, 0, 13.6] as Vec3 },
  cottages: [
    { pos: [-14.9, 0, 7.9] as Vec3, yaw: 0.8 },
    { pos: [14.4, 0, 7.4] as Vec3, yaw: -0.8 },
    { pos: [-19.5, 0, -2.2] as Vec3, yaw: 0.72 },
  ],
} as const

export function portraitScaled(pose: CamPose, aspect: number): CamPose {
  // Narrow / portrait screens: step back proportionally so the subject still fits.
  if (aspect >= 0.86) return pose
  const k = Math.min(1.7, Math.max(1, 0.86 / Math.max(aspect, 0.4)))
  const dx = pose.pos[0] - pose.target[0]
  const dy = pose.pos[1] - pose.target[1]
  const dz = pose.pos[2] - pose.target[2]
  return {
    pos: [pose.target[0] + dx * k, pose.target[1] + dy * k + (k - 1) * 1.4, pose.target[2] + dz * k],
    target: pose.target,
  }
}

export function presetPose(id: CameraPresetId, aspect: number): CamPose {
  let base: CamPose
  switch (id) {
    case 'gathering':
      base = { pos: [0.6, 5.6, 26.0], target: [0.2, 4.8, 4.0] }
      break
    case 'santa':
      base = { pos: [...ANCHORS.santa.view.pos], target: [...ANCHORS.santa.view.target] }
      break
    case 'village':
      base = { pos: [0.0, 10.2, 38.0], target: [0.1, 7.0, -3.0] }
      break
    case 'mailbox':
      base = { pos: [...ANCHORS.mailbox.view.pos], target: [...ANCHORS.mailbox.view.target] }
      break
    case 'snapshot':
      base = { pos: [0.3, 8.8, 39.0], target: [0.2, 7.3, -1.5] }
      break
    case 'overview':
    default:
      base = { pos: [0.4, 8.6, 38.2], target: [0.2, 8.3, 0] }
      break
  }
  return portraitScaled(base, aspect)
}

/** Pose that frames one of the community trees from the front side. */
export function treeViewPose(center: Vec3, scale: number, aspect: number, side: number): CamPose {
  const dist = 20.5 * Math.max(0.82, scale)
  const pose: CamPose = {
    pos: [center[0] + side * 2.2, 5.2 + 2.2 * scale, center[2] + dist],
    target: [center[0], 6.4 * scale + 1.2, center[2]],
  }
  return portraitScaled(pose, aspect)
}

/**
 * A close-up pose for inspecting something at `point`.
 * `sideShift` slides the look-at point toward camera-right, so a positive value moves
 * the subject to the LEFT of centre and the info panel (right) never covers it.
 */
export function focusPose(point: Vec3, camera: Vec3, distance = 4.6, lift = 0.1, sideShift = 0): CamPose {
  const dx = camera[0] - point[0]
  const dz = camera[2] - point[2]
  const len = Math.hypot(dx, dz) || 1
  const ux = dx / len
  const uz = dz / len
  // stay above the ornament — and rise a little with distance so low ornaments are seen
  // over the gift boxes stacked at the foot of the tree (keep in sync with OrnamentPicker)
  const cpos: Vec3 = [point[0] + ux * distance, Math.max(point[1] + 1.15, point[1] + distance * 0.22, 2.2), point[2] + uz * distance]
  // camera right vector: view direction is -u, so right = (-u) × up = (uz, 0, -ux)
  const rx = uz
  const rz = -ux
  const tx = point[0] + rx * sideShift
  const tz = point[2] + rz * sideShift
  return {
    pos: [cpos[0] + rx * sideShift * 0.12, cpos[1], cpos[2] + rz * sideShift * 0.12],
    target: [tx, point[1] + lift, tz],
  }
}
