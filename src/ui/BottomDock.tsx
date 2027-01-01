import { useEffect, useState } from 'react'
import { useApp, type CameraPresetId } from '../state/store'
import { MailIcon, PlusIcon, SantaIcon, SparkleIcon, TreeIcon, UsersIcon } from './icons'

interface DockItem {
  id: CameraPresetId
  label: string
  Icon: typeof TreeIcon
  opensMailbox?: boolean
}

const ITEMS: DockItem[] = [
  { id: 'overview', label: 'Overview', Icon: TreeIcon },
  { id: 'gathering', label: 'Characters', Icon: UsersIcon },
  { id: 'santa', label: 'Santa', Icon: SantaIcon },
  { id: 'village', label: 'Village', Icon: SparkleIcon },
  { id: 'mailbox', label: 'Wishes', Icon: MailIcon, opensMailbox: true },
]

export function BottomDock() {
  const cameraPreset = useApp((s) => s.cameraPreset)
  const modal = useApp((s) => s.modal)
  const requestPreset = useApp((s) => s.requestPreset)
  const clearPanels = useApp((s) => s.clearPanels)
  const openModal = useApp((s) => s.openModal)

  const select = (item: DockItem) => {
    clearPanels()
    requestPreset(item.id)
    if (item.opensMailbox) openModal('mailbox', 'read')
  }

  return (
    <div className="dock-wrap">
      <nav className="dock" aria-label="Explore the Christmas village">
        {ITEMS.map((item) => {
          const active = modal === null && cameraPreset === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`dock-btn ${active ? 'is-active' : ''}`}
              aria-current={active ? 'true' : undefined}
              onClick={() => select(item)}
            >
              <item.Icon className="h-[18px] w-[18px]" />
              <span>{item.label}</span>
            </button>
          )
        })}
        <span className="dock-sep" aria-hidden="true" />
        <button type="button" className="dock-cta" onClick={() => openModal('ornament')}>
          <PlusIcon className="h-[18px] w-[18px]" />
          <span>Add your ornament</span>
        </button>
      </nav>
    </div>
  )
}

const DESKTOP_HINT = 'Drag to look around  ·  Scroll to zoom  ·  Click anything that glows'
const TOUCH_HINT = 'Drag to look around  ·  Pinch to zoom  ·  Tap anything that glows'

export function IntroHint() {
  const [visible, setVisible] = useState(true)
  const [touch, setTouch] = useState(false)

  useEffect(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches)
    const hide = () => setVisible(false)
    const timer = window.setTimeout(hide, 11000)
    window.addEventListener('pointerdown', hide, { once: true, passive: true })
    window.addEventListener('wheel', hide, { once: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', hide)
      window.removeEventListener('wheel', hide)
    }
  }, [])

  if (!visible) return null
  return (
    <div className="intro-hint" aria-hidden="true">
      <span className="intro-hint-star">✦</span> {touch ? TOUCH_HINT : DESKTOP_HINT}
    </div>
  )
}
