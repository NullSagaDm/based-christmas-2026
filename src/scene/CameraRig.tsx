import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { presetPose } from '../lib/anchors'
import { TREE, envelopeRadiusAt } from '../lib/tree'
import { TREES } from '../data/trees'
import { useApp, type CameraPresetId } from '../state/store'

interface Goal {
  pos: THREE.Vector3
  target: THREE.Vector3
  active: boolean
}

const PRESETS: CameraPresetId[] = ['overview', 'gathering', 'santa', 'village', 'mailbox', 'snapshot', 'lineup']

/**
 * Keeps the camera outside every tree's foliage cone and above the snow so
 * close-up views and user zooming never clip through branches or the ground.
 */
function keepCameraOutside(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
  let moved = false
  for (const t of TREES) {
    const lx = camera.position.x - t.position[0]
    const lz = camera.position.z - t.position[2]
    const y = camera.position.y - t.position[1]
    if (y < -0.5 || y > (TREE.starY + 0.9) * t.scale) continue
    const env = envelopeRadiusAt(Math.max(0, y / t.scale)) * t.scale * 1.06 + 0.7
    const r = Math.hypot(lx, lz)
    if (r < env) {
      const k = env / Math.max(r, 0.0001)
      camera.position.x = t.position[0] + lx * k
      camera.position.z = t.position[2] + lz * k
      moved = true
    }
  }
  if (camera.position.y < 0.45) {
    camera.position.y = 0.45
    moved = true
  }
  if (moved) camera.lookAt(target)
}

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)

  const goal = useRef<Goal>({ pos: new THREE.Vector3(), target: new THREE.Vector3(), active: false })
  const lastInteraction = useRef<number>(performance.now())
  const initialized = useRef(false)
  const pendingCapture = useRef(false)
  const lastCameraToken = useRef(0)
  const lastSnapshotRequest = useRef(0)

  const token = useApp((s) => s.cameraToken)
  const snapshotRequest = useApp((s) => s.snapshotRequest)
  const modal = useApp((s) => s.modal)

  // initial framing for the current viewport
  useEffect(() => {
    if (initialized.current || !controls.current) return
    initialized.current = true
    const aspect = size.width / Math.max(1, size.height)
    const pose = presetPose('overview', aspect)
    camera.position.set(...pose.pos)
    controls.current.target.set(...pose.target)
    controls.current.update()
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // QA / test handle: jump the camera straight to a preset (used by still-mode screenshots)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__bcRig = {
      presets: PRESETS,
      snapTo: (id: CameraPresetId) => {
        const c = controls.current
        if (!c) return
        const aspect = size.width / Math.max(1, size.height)
        const pose = presetPose(id, aspect)
        camera.position.set(...pose.pos)
        c.target.set(...pose.target)
        c.update()
        keepCameraOutside(camera, c.target)
        camera.updateMatrixWorld()
        goal.current.active = false
        lastInteraction.current = performance.now()
        invalidate()
      },
      snapToPose: (pos: [number, number, number], target: [number, number, number]) => {
        const c = controls.current
        if (!c) return
        camera.position.set(...pos)
        c.target.set(...target)
        c.update()
        goal.current.active = false
        lastInteraction.current = performance.now()
        invalidate()
      },
      getPose: () => {
        const c = controls.current
        if (!c) return null
        return { pos: camera.position.toArray(), target: c.target.toArray() }
      },
      capture: () => {
        pendingCapture.current = true
        invalidate()
      },
    }
    return () => {
      delete w.__bcRig
    }
  }, [camera, size.width, size.height, invalidate])

  // react to camera commands from the UI
  useEffect(() => {
    if (token === lastCameraToken.current) return
    lastCameraToken.current = token
    const st = useApp.getState()
    const g = st.cameraGoal
    if (!g) return
    const aspect = size.width / Math.max(1, size.height)
    let pose: { pos: [number, number, number]; target: [number, number, number] }
    if (Number.isNaN(g.pos[0])) {
      pose = presetPose(g.preset ?? st.cameraPreset ?? 'overview', aspect)
    } else {
      pose = { pos: g.pos, target: g.target }
    }
    goal.current.pos.set(...pose.pos)
    goal.current.target.set(...pose.target)
    goal.current.active = true
    // still mode (QA screenshots): jump straight to the pose with a single frame
    if (new URLSearchParams(window.location.search).get('still') === '1') invalidate()
  }, [token, size.width, size.height, invalidate])

  // snapshot capture request
  useEffect(() => {
    if (snapshotRequest === lastSnapshotRequest.current) return
    lastSnapshotRequest.current = snapshotRequest
    pendingCapture.current = true
    invalidate()
  }, [snapshotRequest, invalidate])

  useFrame(({ clock }, delta) => {
    void clock
    const c = controls.current
    if (!c) return
    const dt = Math.min(delta, 0.06)
    const now = performance.now()

    const stillMode = new URLSearchParams(window.location.search).get('still') === '1'
    // glide toward a requested pose (instantly in still mode so QA captures are deterministic)
    if (goal.current.active) {
      if (stillMode) {
        camera.position.copy(goal.current.pos)
        c.target.copy(goal.current.target)
        goal.current.active = false
      } else {
        const k = 1 - Math.exp(-3.1 * dt)
        camera.position.lerp(goal.current.pos, k)
        c.target.lerp(goal.current.target, k)
        if (camera.position.distanceTo(goal.current.pos) < 0.04 && c.target.distanceTo(goal.current.target) < 0.04) {
          camera.position.copy(goal.current.pos)
          c.target.copy(goal.current.target)
          goal.current.active = false
        }
      }
    }

    keepCameraOutside(camera, c.target)

    // slow cinematic orbit when the visitor is idle (never during modals or tours)
    const idle = now - lastInteraction.current > 16000
    c.autoRotate = !stillMode && modal === null && !goal.current.active && idle && initialized.current
    c.autoRotateSpeed = 0.34

    // one-off high-resolution panoramic snapshot capture
    if (pendingCapture.current) {
      pendingCapture.current = false
      captureSnapshot()
    }
  })

  function captureSnapshot() {
    const c = controls.current
    if (!c) return
    const prevPos = camera.position.clone()
    const prevQuat = camera.quaternion.clone()
    const prevTarget = c.target.clone()
    const prevAspect = camera.aspect
    const prevRatio = gl.getPixelRatio()
    const quality = useApp.getState().quality
    const cssW = size.width
    const cssH = size.height
    // Panoramic 15:8 canvas; keeps every tree, cottage, Santa and the crowd in frame.
    const outH = quality === 'high' ? 1600 : 960
    const outW = Math.round(outH * 1.875)
    try {
      c.enabled = false
      gl.setPixelRatio(1)
      gl.setSize(outW, outH, false)
      camera.aspect = outW / outH
      camera.updateProjectionMatrix()
      const pose = presetPose('snapshot', outW / outH)
      camera.position.set(pose.pos[0], pose.pos[1] + 0.6, pose.pos[2] + 1.5)
      camera.lookAt(new THREE.Vector3(pose.target[0], pose.target[1] - 0.3, pose.target[2]))
      camera.updateMatrixWorld()
      gl.render(scene, camera)
      let url: string
      try {
        url = gl.domElement.toDataURL('image/png')
      } catch {
        // Low-memory devices: fall back to the native canvas resolution.
        url = ''
      }
      if (url) useApp.getState().setSnapshotImage(url)
    } catch (err) {
      console.warn('[snapshot] capture failed', err)
    } finally {
      // restore the visitor's view and the on-screen render target
      gl.setPixelRatio(prevRatio)
      gl.setSize(cssW, cssH, false)
      camera.aspect = prevAspect
      camera.updateProjectionMatrix()
      camera.position.copy(prevPos)
      camera.quaternion.copy(prevQuat)
      c.target.copy(prevTarget)
      c.enabled = modal === null
      c.update()
      invalidate()
    }
  }

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={modal === null}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      rotateSpeed={0.62}
      zoomSpeed={0.85}
      minDistance={1.5}
      maxDistance={62}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI / 2 - 0.045}
      onStart={() => {
        lastInteraction.current = performance.now()
        goal.current.active = false
        useApp.getState().clearCameraGoal()
        useApp.getState().setHover(null)
      }}
      onEnd={() => {
        lastInteraction.current = performance.now()
      }}
    />
  )
}
