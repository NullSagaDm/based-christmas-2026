// Central ornament picker (Phase 1.1) — fixes the "wrong ornament selected" bug.
//
// Instead of dozens of overlapping transparent hit spheres competing through
// R3F's event bubbling, ONE ray is cast per pointer event:
//   1. every community / official ornament is tested analytically as a
//      ray–sphere against its true radius (nearest hit first),
//   2. the same ray is tested against the opaque OCCLUDERS (tree silhouettes,
//      trunks, characters, gifts, sleigh, Santa, cottages, mailbox, lamp posts),
//   3. the nearest ornament only wins if nothing opaque sits in front of it —
//      ornaments hidden behind branches or other objects can never be selected,
//   4. transparent glass, highlight sprites and glow sprites are never occluders.
//
// Works identically for mouse and touch (pointer events), with a drag threshold
// so orbiting never triggers a selection. Exposes window.__bcPick for QA.

import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useApp } from '../state/store'
import { BASE_ITEMS, COMMUNITY_ITEMS, featuredDisplay, ornamentRadialAz, userOrnamentItems, type UserOrnamentItem } from './ornamentModel'
import { REGISTRY, TREE_GROUPS, slotForOrnament } from '../data/registry'
import { PEOPLE } from '../data/people'
import { EXTRA_MEMBERS } from '../data/cast'

/**
 * photo_1 … photo_33 numeric IDs in PEOPLE order (no photo_32 — that is the Base logo),
 * followed by the 16 extra community members photo_34 … photo_49 (index = memberIndex).
 */
const PEOPLE_NUMBERS = [...PEOPLE, ...EXTRA_MEMBERS].map((p) => Number(p.id.slice(1)))
import { ornamentCloseUpPose } from '../lib/ornamentVantage'

interface PickHit {
  kind: 'ornament' | 'base'
  id: string
  label: string
  dist: number
  occDist: number
  position: [number, number, number]
  radius: number
}

const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const ray = new THREE.Ray()
const oc = new THREE.Vector3()
const tmpPos = new THREE.Vector3()
const tmpPoint = new THREE.Vector3()
const tmpCam = new THREE.Vector3()
const tmpDir = new THREE.Vector3()

const OCCLUSION_EPS = 0.34

function collectOccluders(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  root.traverse((o) => {
    if (o.userData && o.userData.occluder) out.push(o)
  })
  return out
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

interface Target {
  kind: PickHit['kind']
  id: string
  label: string
  center: THREE.Vector3
  radius: number
}

function buildTargets(users: UserOrnamentItem[]): Target[] {
  const out: Target[] = []
  for (const c of COMMUNITY_ITEMS) out.push({ kind: 'ornament', id: c.o.id, label: c.o.name, center: c.position, radius: c.radius * 1.06 })
  for (const b of BASE_ITEMS) out.push({ kind: 'base', id: b.id, label: 'Base logo ornament', center: b.position, radius: b.radius * 1.06 })
  for (const u of users) out.push({ kind: 'ornament', id: u.o.id, label: u.o.name, center: u.position, radius: u.radius * 1.06 })
  return out
}

export function OrnamentPicker() {
  const { gl, camera, scene, size } = useThree()

  useEffect(() => {
    const el = gl.domElement
    let downX = 0
    let downY = 0
    let downT = 0
    let raf = 0
    let lastMoveX = 0
    let lastMoveY = 0
    let cursorOn = false

    const setCursor = (on: boolean) => {
      if (on === cursorOn) return
      cursorOn = on
      document.body.style.cursor = on ? 'pointer' : ''
    }

    const pickAt = (clientX: number, clientY: number): PickHit | null => {
      const rect = el.getBoundingClientRect()
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(ndc, camera)
      ray.origin.copy(raycaster.ray.origin)
      ray.direction.copy(raycaster.ray.direction)
      const st = useApp.getState()
      const targets = buildTargets(userOrnamentItems(st.communityOrnaments))
      let best: { t: Target; dist: number } | null = null
      for (const t of targets) {
        const d = raySphere(ray.origin, ray.direction, t.center, t.radius)
        if (d !== null && (!best || d < best.dist)) best = { t, dist: d }
      }
      if (!best) return null
      // nearest opaque geometry along the same ray
      const occluders = collectOccluders(scene)
      raycaster.far = best.dist + 1
      const hits = raycaster.intersectObjects(occluders, false)
      let occDist = Infinity
      for (const h of hits) {
        if (h.distance < occDist) occDist = h.distance
        break
      }
      raycaster.far = Infinity
      if (occDist < best.dist - OCCLUSION_EPS) return null
      return {
        kind: best.t.kind,
        id: best.t.id,
        label: best.t.label,
        dist: best.dist,
        occDist: Number.isFinite(occDist) ? occDist : -1,
        position: [best.t.center.x, best.t.center.y, best.t.center.z],
        radius: best.t.radius / 1.06,
      }
    }

    const hoverFromEvent = (clientX: number, clientY: number) => {
      const st = useApp.getState()
      if (st.modal !== null) {
        st.setHover(null)
        setCursor(false)
        return
      }
      const hit = pickAt(clientX, clientY)
      if (hit) {
        st.setHover({ kind: hit.kind, id: hit.id, label: hit.label, pos: hit.position })
        setCursor(true)
      } else {
        // only clear the hover the picker itself owns — characters & the mailbox
        // set their own hover through R3F pointer events.
        const cur = st.hover
        if (cur && (cur.kind === 'ornament' || cur.kind === 'base')) st.setHover(null)
        if (cursorOn) setCursor(false)
      }
    }

    const onMove = (ev: PointerEvent) => {
      lastMoveX = ev.clientX
      lastMoveY = ev.clientY
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        hoverFromEvent(lastMoveX, lastMoveY)
      })
    }

    const onDown = (ev: PointerEvent) => {
      downX = ev.clientX
      downY = ev.clientY
      downT = performance.now()
    }

    const select = (hit: PickHit) => {
      const st = useApp.getState()
      const users = userOrnamentItems(st.communityOrnaments)
      // radial azimuth of the ornament around its tree axis (straight-out vantage candidate)
      let radialAz = Math.atan2(camera.position.x - hit.position[0], camera.position.z - hit.position[2])
      const own = ornamentRadialAz(hit.kind, hit.id, users)
      if (own !== undefined) radialAz = own
      const pose = ornamentCloseUpPose({ id: hit.id, position: hit.position, radius: hit.radius, radialAz, camera, scene, viewW: size.width, viewH: size.height })
      st.setSelectedOrnament({ kind: hit.kind, id: hit.id })
      if (hit.kind === 'base') {
        st.setBasePanel(true)
      } else {
        const c = COMMUNITY_ITEMS.find((x) => x.o.id === hit.id)
        if (c) {
          const d = featuredDisplay(c.o, st.communityOrnaments)
          st.selectPerson({ avatar: d.avatar, name: d.name, handle: d.handle })
        } else {
          const u = users.find((x) => x.o.id === hit.id)
          if (u) st.selectPerson({ avatar: u.o.avatarUrl, name: u.o.name, handle: u.o.handle })
        }
      }
      st.setHover(null)
      st.flyTo(pose.pos, pose.target)
    }

    const onUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - downX, ev.clientY - downY)
      if (moved > 7 || performance.now() - downT > 700) return
      const st = useApp.getState()
      if (st.modal !== null) return
      const hit = pickAt(ev.clientX, ev.clientY)
      if (hit) select(hit)
      setCursor(false)
    }

    const onLeave = () => {
      useApp.getState().setHover(null)
      setCursor(false)
    }
    const onWheel = () => {
      useApp.getState().setHover(null)
    }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('pointercancel', onLeave)
    el.addEventListener('wheel', onWheel, { passive: true })

    // ── QA / verification handle ─────────────────────────────────────────────
    // `audit()` evaluates every ornament without rendering: geometric visibility from the
    // current camera, from a face-on radial vantage, the picker's nearest-visible result
    // on that ray, and the close-up pose produced for the current viewport.
    const audit = () => {
      const st = useApp.getState()
      const users = userOrnamentItems(st.communityOrnaments)
      const targets = buildTargets(users)
      const occluders = collectOccluders(scene)
      const cam = camera as THREE.PerspectiveCamera
      const clearAlong = (from: THREE.Vector3, center: THREE.Vector3, radius: number) => {
        tmpDir.subVectors(center, from)
        const d = tmpDir.length()
        tmpDir.multiplyScalar(1 / d)
        raycaster.set(from, tmpDir)
        raycaster.camera = cam
        raycaster.far = d + 1
        const hits = raycaster.intersectObjects(occluders, false)
        raycaster.far = Infinity
        const surf = radius * 0.85
        const clearance = hits.length && hits[0].distance < d ? hits[0].distance - (d - surf) : -99
        return { clear: clearance < -90 || clearance > -0.04, clearance: Number(clearance.toFixed(3)), dist: Number(d.toFixed(2)) }
      }
      const nearestOnRay = (from: THREE.Vector3, center: THREE.Vector3) => {
        tmpDir.subVectors(center, from).normalize()
        let best: { id: string; dist: number; rad: number } | null = null
        for (const t of targets) {
          const d = raySphere(from, tmpDir, t.center, t.radius)
          if (d !== null && (!best || d < best.dist)) best = { id: t.id, dist: d, rad: t.radius }
        }
        if (!best) return { id: null as string | null, occluded: false }
        tmpCam.copy(tmpDir)
        raycaster.set(from, tmpCam)
        raycaster.camera = cam
        raycaster.far = best.dist + 1
        const hits = raycaster.intersectObjects(occluders, false)
        raycaster.far = Infinity
        const occluded = hits.length > 0 && hits[0].distance < best.dist - OCCLUSION_EPS
        return { id: occluded ? null : best.id, occluded }
      }
      const projCam = new THREE.PerspectiveCamera(cam.fov, size.width / Math.max(1, size.height), 0.1, 460)
      const rows = targets.map((t) => {
        const center = t.center
        let radialAz = Math.atan2(center.x, center.z)
        const own = ornamentRadialAz(t.kind, t.id, users)
        if (own !== undefined) radialAz = own
        const r = t.radius / 1.06
        // face-on vantage 7 units out along the ornament's own radial direction, at its height
        const vantage = new THREE.Vector3(center.x + Math.sin(radialAz) * 7, center.y + 0.9, center.z + Math.cos(radialAz) * 7)
        const face = clearAlong(vantage, center, r)
        const pickFace = face.clear ? nearestOnRay(vantage, center) : { id: null, occluded: true }
        const over = clearAlong(new THREE.Vector3(cam.position.x, cam.position.y, cam.position.z), center, r)
        const pose = ornamentCloseUpPose({ id: t.id, position: [center.x, center.y, center.z], radius: r, radialAz, camera: cam, scene, viewW: size.width, viewH: size.height })
        const fpos = new THREE.Vector3(pose.pos[0], pose.pos[1], pose.pos[2])
        const focus = clearAlong(fpos, center, r)
        const focusPick = focus.clear ? nearestOnRay(fpos, center) : { id: null, occluded: true }
        projCam.position.copy(fpos)
        projCam.lookAt(pose.target[0], pose.target[1], pose.target[2])
        projCam.updateMatrixWorld()
        projCam.updateProjectionMatrix()
        const ndc = center.clone().project(projCam)
        const pxPerUnit = size.height / (2 * Math.tan((cam.fov * Math.PI) / 360) * focus.dist)
        let meta: Record<string, unknown> = {}
        if (t.kind === 'ornament') {
          const o = REGISTRY.find((x) => x.id === t.id)
          if (o) {
            const slot = slotForOrnament(o)
            const cfg = TREE_GROUPS[o.treeIndex]?.config
            meta = {
              name: o.name,
              handle: o.handle,
              ornamentKind: o.kind,
              avatar: o.avatar,
              tile: o.tile,
              treeIndex: o.treeIndex,
              treeId: o.treeId,
              treeName: o.treeName,
              treePosition: cfg ? cfg.position : undefined,
              treeScale: cfg ? cfg.scale : undefined,
              slotIndex: o.slotIndex,
              memberIndex: o.memberIndex,
              photo: `photo_${PEOPLE_NUMBERS[o.memberIndex]}`,
              slot: { tier: slot.tier, angle: Number(slot.angle.toFixed(3)), radius: Number(slot.radius.toFixed(3)), y: Number(slot.y.toFixed(3)), size: slot.size },
            }
          } else {
            const u = users.find((x) => x.o.id === t.id)
            if (u) {
              const ti = Math.max(0, TREE_GROUPS.findIndex((g) => g.config.id === u.o.treeId))
              const cfg = TREE_GROUPS[ti]?.config
              meta = {
                name: u.o.name,
                handle: u.o.handle,
                ornamentKind: 'community',
                avatar: u.o.avatarUrl,
                treeIndex: ti,
                treeId: u.o.treeId,
                treeName: cfg ? cfg.name : u.o.treeId,
                treePosition: cfg ? cfg.position : undefined,
                treeScale: cfg ? cfg.scale : undefined,
                slotId: u.o.slotId,
                slot: { size: u.o.size },
              }
            }
          }
        }
        return {
          kind: t.kind,
          id: t.id,
          ...meta,
          radius: Number(r.toFixed(3)),
          center: [center.x, center.y, center.z].map((n) => Number(n.toFixed(2))) as [number, number, number],
          radialAz: Number(radialAz.toFixed(3)),
          faceClear: face.clear,
          faceClearance: face.clearance,
          facePick: pickFace.id,
          overviewClear: over.clear,
          overviewClearance: over.clearance,
          focusClear: focus.clear,
          focusClearance: focus.clearance,
          focusPick: focusPick.id,
          focusNdc: [Number(ndc.x.toFixed(3)), Number(ndc.y.toFixed(3))],
          focusPxDiameter: Number((2 * r * pxPerUnit).toFixed(1)),
          focusCam: pose.pos.map((n) => Number(n.toFixed(2))),
        }
      })
      return rows
    }

    // QA / debug handle
    ;(window as unknown as Record<string, unknown>).__bcPick = {
      pick: (x: number, y: number) => pickAt(x, y),
      targets: () => buildTargets(userOrnamentItems(useApp.getState().communityOrnaments)).map((t) => ({ kind: t.kind, id: t.id, radius: t.radius, center: [t.center.x, t.center.y, t.center.z] as [number, number, number] })),
      audit,
    }

    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('pointercancel', onLeave)
      el.removeEventListener('wheel', onWheel)
      if (raf) cancelAnimationFrame(raf)
      document.body.style.cursor = ''
      void tmpPos
    }
  }, [gl, camera, scene, size.width, size.height])

  return null
}
