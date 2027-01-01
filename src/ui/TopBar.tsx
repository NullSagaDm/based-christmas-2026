import { useApp } from '../state/store'
import { music, TRACK_URL } from '../lib/audio'
import { PassportIcon, SearchIcon, SoundOffIcon, SoundOnIcon } from './icons'
import { AccountMenu } from './AccountMenu'
import { CreatorCredit } from './CreatorCredit'

export function TopBar() {
  const soundOn = useApp((s) => s.soundOn)
  const setSoundOn = useApp((s) => s.setSoundOn)
  const openModal = useApp((s) => s.openModal)

  const toggleSound = () => {
    const next = !soundOn
    if (next) music.start()
    else music.stop()
    setSoundOn(next)
  }

  return (
    <header className="topbar">
      <div className="brand" aria-label="Based Christmas 2026">
        <span className="brand-mark" aria-hidden="true">
          <img className="brand-mark-img" src="/assets/site-logo.png" alt="" draggable={false} />
        </span>
        <div className="brand-text">
          <div className="brand-title">
            <span>Based Christmas</span> <span className="brand-year">2026</span>
          </div>
          {/* desktop: fixed bottom-left by CSS; mobile: in-flow directly under the title */}
          <CreatorCredit />
          <p className="brand-tagline">Many trees. One community. One Christmas on Base.</p>
        </div>
      </div>

      <nav className="top-actions" aria-label="Experience menu">
        <AccountMenu />
        {TRACK_URL && <button
          type="button"
          className={`top-btn top-btn--icon ${soundOn ? 'is-on' : ''}`}
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Turn background music off' : 'Turn background music on'}
          title={soundOn ? 'Background music: on' : 'Background music: off'}
        >
          {soundOn ? <SoundOnIcon className="h-[18px] w-[18px]" /> : <SoundOffIcon className="h-[18px] w-[18px]" />}
          <span className="top-btn-label">{soundOn ? 'Sound on' : 'Sound off'}</span>
        </button>}
        <button type="button" className="top-btn" onClick={() => openModal('finder')} aria-label="Find an ornament or a friend">
          <SearchIcon className="h-[18px] w-[18px]" />
          <span className="top-btn-label">Find</span>
        </button>
        <button type="button" className="top-btn" onClick={() => openModal('passport')} aria-label="Open Christmas passport">
          <PassportIcon className="h-[18px] w-[18px]" />
          <span className="top-btn-label">Passport</span>
        </button>
      </nav>
    </header>
  )
}
