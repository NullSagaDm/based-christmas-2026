import * as THREE from 'three'
import { COMMUNITY_BY_ID, communityAvatar, featuredDisplay, ornamentAnchor, ornamentRadialAz, userOrnamentItems } from '../scene/ornamentModel'
import { focusPose } from '../lib/anchors'
import { ornamentCloseUpPose } from '../lib/ornamentVantage'
import { useApp, type SelectedOrnament } from '../state/store'

interface BcHandle {
  camera?: THREE.Camera
  scene?: THREE.Scene
}

/** Fly the camera to a comfortable close-up of one ornament (desktop keeps it left of the panel). */
export function focusOrnament(kind: SelectedOrnament['kind'], id: string): boolean {
  const st = useApp.getState()
  const users = userOrnamentItems(st.communityOrnaments)
  const a = ornamentAnchor(kind, id, users)
  if (!a) return false
  const p = a.position
  const bc = (window as unknown as { __bc?: BcHandle }).__bc
  const radialAz = ornamentRadialAz(kind, id, users)
  if (bc?.camera && bc.scene && radialAz !== undefined) {
    // bounds-based distance + occluder-aware azimuth: the profile picture is always framed in the clear
    const pose = ornamentCloseUpPose({
      id,
      position: [p.x, p.y, p.z],
      radius: a.radius,
      radialAz,
      camera: bc.camera,
      scene: bc.scene,
      viewW: window.innerWidth,
      viewH: Math.max(1, window.innerHeight),
    })
    st.flyTo(pose.pos, pose.target)
    return true
  }
  // fallback (no 3D bridge yet): approach along the current viewing direction
  const cam = bc?.camera?.position
  const aspect = window.innerWidth / Math.max(1, window.innerHeight)
  const mobile = aspect < 0.8
  const dist = Math.max(mobile ? 4.2 : 2.6, a.radius * (mobile ? 22 : 10.4))
  const pose = focusPose([p.x, p.y, p.z], cam ? [cam.x, cam.y, cam.z] : [0, 8, 26], dist, mobile ? -dist * 0.18 : 0.1, mobile ? 0 : dist * 0.27)
  st.flyTo(pose.pos, pose.target)
  return true
}

/**
 * Select an ornament from the finder / gallery / "Add your ornament" flow:
 * highlight it, fly the camera to it and open its profile panel.
 * Works for the 48 featured members (fixed slots) and for every persisted
 * community-member ornament (allocated from the database).
 */
export function selectCommunityOrnament(id: string, closeModalFirst = true): boolean {
  const st = useApp.getState()
  const c = COMMUNITY_BY_ID.get(id)
  if (c) {
    if (closeModalFirst) st.closeModal()
    st.setBasePanel(false)
    st.setSelectedOrnament({ kind: 'ornament', id })
    // Only profile picture, name and X username — never any invented real-world details.
    const d = featuredDisplay(c.o, st.communityOrnaments)
    st.selectPerson({ avatar: communityAvatar(c.o), name: d.name, handle: d.handle })
    focusOrnament('ornament', id)
    return true
  }
  const u = userOrnamentItems(st.communityOrnaments).find((x) => x.o.id === id)
  if (!u) return false
  if (closeModalFirst) st.closeModal()
  st.setBasePanel(false)
  st.setSelectedOrnament({ kind: 'ornament', id })
  st.selectPerson({ avatar: u.o.avatarUrl, name: u.o.name, handle: u.o.handle })
  focusOrnament('ornament', id)
  return true
}

/** Select a persisted community-member ornament (from the database list). */
export function selectUserOrnament(o: { id: string; name: string; handle: string; avatarUrl: string }, closeModalFirst = true): void {
  const st = useApp.getState()
  if (closeModalFirst) st.closeModal()
  st.setBasePanel(false)
  st.setSelectedOrnament({ kind: 'ornament', id: o.id })
  st.selectPerson({ avatar: o.avatarUrl, name: o.name, handle: o.handle })
  focusOrnament('ornament', o.id)
}

export function selectBaseOrnament(id: string, closeModalFirst = true): void {
  const st = useApp.getState()
  if (closeModalFirst) st.closeModal()
  st.setSelectedOrnament({ kind: 'base', id })
  st.selectPerson(null)
  st.setBasePanel(true)
  focusOrnament('base', id)
}
