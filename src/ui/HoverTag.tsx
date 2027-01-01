import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useApp, type HoverInfo } from '../state/store'

const DOT: Record<HoverInfo['kind'], string> = {
  ornament: '#ffd98a',
  base: '#6fa8ff',
  char: '#ffd98a',
  mailbox: '#ffb86b',
  fireworks: '#6f9bff',
}

interface BcHandle {
  camera?: THREE.Camera
}

/**
 * Single DOM hover label shared by community ornaments, official Base ornaments,
 * characters and the mailbox. It projects the hovered object's world
 * position to screen each frame and disappears the instant `store.hover` clears
 * (pointer leaves, wheel zoom, orbit drag, modal open, window blur).
 */
export function HoverTag() {
  const hover = useApp((s) => s.hover)
  const modal = useApp((s) => s.modal)
  const ref = useRef<HTMLDivElement>(null)
  const hoverRef = useRef(hover)
  hoverRef.current = hover

  useEffect(() => {
    const clear = () => useApp.getState().setHover(null)
    const onWheel = () => clear()
    const onLeave = () => clear()
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('blur', onLeave)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('blur', onLeave)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  useEffect(() => {
    if (!hover) return
    let raf = 0
    const v = new THREE.Vector3()
    const tick = () => {
      const h = hoverRef.current
      const el = ref.current
      const bc = (window as unknown as { __bc?: BcHandle }).__bc
      if (!h || !el || !bc?.camera) return
      v.set(h.pos[0], h.pos[1], h.pos[2]).project(bc.camera)
      const w = window.innerWidth
      const ht = window.innerHeight
      const x = (v.x * 0.5 + 0.5) * w
      const y = (-v.y * 0.5 + 0.5) * ht
      const visible = v.z < 1 && x > -80 && x < w + 80 && y > -40 && y < ht + 40
      el.style.opacity = visible ? '1' : '0'
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -130%)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [hover !== null])

  if (!hover || modal !== null) return null
  return (
    <div ref={ref} className="hover-tag hover-tag--float" aria-hidden="true" style={{ opacity: 0 }}>
      <span className="hover-tag-dot" style={{ background: DOT[hover.kind] }} />
      {hover.label}
    </div>
  )
}
