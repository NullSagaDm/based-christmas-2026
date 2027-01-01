import { AnimatePresence, motion } from 'framer-motion'
import { useApp } from '../state/store'
import { xProfileUrl } from '../data/roster'
import { CloseIcon } from './icons'

/** The Base logo — the original solid blue square, copied byte-exact from the asset folder. */
export const BASE_LOGO_SRC = '/assets/base-logo.jpg'

/** Character / user-ornament panel — ONLY profile picture, name and X username. */
export function PersonPanel() {
  const person = useApp((s) => s.personPanel)
  const selectPerson = useApp((s) => s.selectPerson)
  return (
    <AnimatePresence>
      {person && (
        <motion.aside
          key="person-panel"
          className="info-panel side-panel"
          role="dialog"
          aria-label={`${person.name} profile`}
          initial={{ opacity: 0, x: 28, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 20, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        >
          <button type="button" className="panel-close" onClick={() => selectPerson(null)} aria-label="Close profile">
            <CloseIcon className="h-4 w-4" />
          </button>
          <div className="person-avatar-wrap">
            <span className="person-avatar-halo" aria-hidden="true" />
            <img className="person-avatar" src={person.avatar} alt={`${person.name} profile picture`} draggable={false} />
          </div>
          <h3 className="person-name">{person.name}</h3>
          {xProfileUrl(person.handle) ? (
            <a
              className="person-handle person-handle--link"
              href={xProfileUrl(person.handle)!}
              target="_blank"
              rel="noopener noreferrer"
              title={`Open ${person.handle} on X`}
            >
              {person.handle}
            </a>
          ) : (
            <p className="person-handle">{person.handle}</p>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

/** Base logo ornament panel. */
export function BaseOrnamentPanel() {
  const open = useApp((s) => s.basePanelOpen)
  const setBasePanel = useApp((s) => s.setBasePanel)
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="base-panel"
          className="info-panel side-panel base-panel"
          role="dialog"
          aria-label="Base logo ornament"
          initial={{ opacity: 0, x: 28, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 20, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        >
          <button type="button" className="panel-close" onClick={() => setBasePanel(false)} aria-label="Close">
            <CloseIcon className="h-4 w-4" />
          </button>
          <p className="panel-eyebrow">Base ornament</p>
          <div className="project-logo-plate">
            <img className="project-logo" src={BASE_LOGO_SRC} alt="Base logo" draggable={false} />
          </div>
          <h3 className="person-name">Base</h3>
          <p className="person-handle">Built on Base</p>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

export function Toast() {
  const toast = useApp((s) => s.toast)
  return (
    <div className="toast-layer" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="toast"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
