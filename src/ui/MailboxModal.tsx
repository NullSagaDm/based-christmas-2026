import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Modal } from './Modal'
import { useApp } from '../state/store'
import { WISH_MAX_LENGTH, WISH_MIN_LENGTH, type Wish } from '../data/wishes'
import { HeartIcon, MailIcon, SendIcon, SnowflakeIcon, StarIcon, XLogoIcon } from './icons'
import { connectX } from '../lib/auth'
import { loadWishes, sealWish } from '../lib/community'

function WishCard({ wish, fresh }: { wish: Wish; fresh: boolean }) {
  const style = { '--seal': wish.seal, '--stamp': wish.stamp } as CSSProperties
  // Authors without a cached profile picture show the initial in the same gold ring.
  const initial = (wish.authorName.trim().charAt(0) || '✦').toUpperCase()
  return (
    <motion.article
      className={`wish-card ${fresh ? 'is-fresh' : ''}`}
      style={style}
      initial={fresh ? { opacity: 0, y: -18, rotate: -1.5, scale: 0.96 } : false}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 240, damping: 20 }}
    >
      <div className="wish-card-top">
        <span className="wish-avatar" aria-hidden="true">
          <span className="wish-avatar-fallback">{initial}</span>
          {wish.avatar && (
            <img
              src={wish.avatar}
              alt=""
              draggable={false}
              loading="lazy"
              onError={(e) => {
                // keep the initials fallback visible if the cached picture is unavailable
                e.currentTarget.style.display = 'none'
              }}
            />
          )}
        </span>
        <span className="wish-postmark">North Pole · Base</span>
        {fresh && <span className="wish-badge wish-badge--fresh">Just sealed</span>}
      </div>
      <p className="wish-text">“{wish.text}”</p>
      <div className="wish-card-foot">
        <span className="wish-author">
          <strong>{wish.authorName}</strong>
          <span>{wish.authorHandle}</span>
        </span>
        <span className="wish-date">{wish.date}</span>
      </div>
      <span className="wish-wax" aria-hidden="true">
        <StarIcon className="h-4 w-4" />
      </span>
    </motion.article>
  )
}

export function MailboxModal() {
  const open = useApp((s) => s.modal === 'mailbox')
  const tab = useApp((s) => s.mailboxTab)
  const closeModal = useApp((s) => s.closeModal)
  const openModal = useApp((s) => s.openModal)
  const wishes = useApp((s) => s.wishes)
  const wishesStatus = useApp((s) => s.wishesStatus)
  const user = useApp((s) => s.authUser)

  const [text, setText] = useState('')
  const [sealing, setSealing] = useState(false)
  const [justSealedId, setJustSealedId] = useState<string | null>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const busyRef = useRef(false)

  // persisted wishes are re-read from the database whenever the mailbox opens (fresh across devices)
  useEffect(() => {
    if (open) void loadWishes(true)
  }, [open])

  useEffect(() => {
    if (open && tab === 'write' && user) {
      const t = window.setTimeout(() => taRef.current?.focus(), 320)
      return () => window.clearTimeout(t)
    }
  }, [open, tab, user])

  const remaining = WISH_MAX_LENGTH - text.length
  const canSend = text.trim().length >= WISH_MIN_LENGTH && !sealing && !!user

  const send = async () => {
    if (!canSend || busyRef.current) return
    busyRef.current = true
    setSealing(true)
    try {
      const [res] = await Promise.all([sealWish(text), new Promise((r) => window.setTimeout(r, 550))])
      if (res.status === 401) {
        const cur = useApp.getState()
        cur.setAuth(null, 'ready')
        cur.showToast('Your X session has ended — connect X again to seal your wish.', 4600)
        return
      }
      if (!res.wish) {
        useApp.getState().showToast('Could not seal your wish right now — please try again.', 4200)
        return
      }
      setJustSealedId(res.wish.id)
      setText('')
      useApp.getState().openModal('mailbox', 'read')
      useApp.getState().showToast('Your wish is sealed in the mailbox ✦', 3600)
    } finally {
      busyRef.current = false
      setSealing(false)
    }
  }

  const header = (
    <div className="modal-head">
      <div className="modal-eyebrow">
        <MailIcon className="h-4 w-4" /> The wishing mailbox
      </div>
      <h2 className="modal-title">The Wishing Mailbox</h2>
      <p className="modal-sub">Write a wish for Base and its future in 2027 — or open letters from the community.</p>
    </div>
  )

  return (
    <Modal open={open} onClose={closeModal} label="The Wishing Mailbox" size="xl" header={header}>
      <div className="mailbox-tabs" role="tablist" aria-label="Mailbox views">
        <button
          type="button"
          role="tab"
          id="tab-write"
          aria-selected={tab === 'write'}
          aria-controls="panel-write"
          className={`mailbox-tab ${tab === 'write' ? 'is-active' : ''}`}
          onClick={() => openModal('mailbox', 'write')}
        >
          <SendIcon className="h-4 w-4" /> Make a wish
        </button>
        <button
          type="button"
          role="tab"
          id="tab-read"
          aria-selected={tab === 'read'}
          aria-controls="panel-read"
          className={`mailbox-tab ${tab === 'read' ? 'is-active' : ''}`}
          onClick={() => openModal('mailbox', 'read')}
        >
          <HeartIcon className="h-4 w-4" /> Community wishes
          <span className="mailbox-tab-count">{wishes.length}</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === 'write' ? (
          <motion.div
            key="write"
            id="panel-write"
            role="tabpanel"
            aria-labelledby="tab-write"
            className="mailbox-write"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22 }}
          >
            <div className="letter-editor">
              <label htmlFor="wish-input" className="letter-editor-label">
                Your wish for Base in 2027
              </label>
              <textarea
                id="wish-input"
                ref={taRef}
                className="wish-textarea"
                value={text}
                maxLength={WISH_MAX_LENGTH}
                rows={5}
                spellCheck
                placeholder="My wish is to see even more creative builders joining Base in 2027…"
                onChange={(e) => setText(e.target.value.slice(0, WISH_MAX_LENGTH))}
              />
              <div className="letter-editor-foot">
                <span className={`wish-counter ${remaining <= 20 ? 'is-low' : ''}`} aria-live="polite">
                  {text.length} / {WISH_MAX_LENGTH}
                </span>
                <span className="wish-editor-hint">Short, bright and from the heart ✦</span>
              </div>
              <div className="mailbox-actions">
                {user ? (
                  <button type="button" className={`send-btn ${sealing ? 'is-sealing' : ''}`} disabled={!canSend} onClick={() => void send()}>
                    {sealing ? (
                      <>
                        <span className="btn-spinner" aria-hidden="true" /> Sealing your letter…
                      </>
                    ) : (
                      <>
                        <SendIcon className="h-[18px] w-[18px]" /> Seal &amp; send to the North Pole
                      </>
                    )}
                  </button>
                ) : (
                  <button type="button" className="send-btn" onClick={() => connectX()}>
                    <XLogoIcon className="h-[17px] w-[17px]" /> Connect X to seal your wish
                  </button>
                )}
                <button type="button" className="ghost-link" onClick={() => openModal('mailbox', 'read')}>
                  Read community wishes →
                </button>
              </div>
              {user ? (
                <p className="identity-note">
                  <span className="acct-avatar acct-avatar--sm" aria-hidden="true">
                    <img src={user.avatarUrl} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                  </span>
                  Signing as <strong>{user.name}</strong> <span>@{user.username}</span>
                </p>
              ) : (
                <p className="identity-note">
                  Connect X to sign your wish with your name, @username and profile picture.
                  <button type="button" className="ghost-link" onClick={() => connectX()}>
                    <XLogoIcon className="h-[13px] w-[13px]" /> Connect X
                  </button>
                </p>
              )}
              <p className="phase-note">
                Every wish you seal is saved with your connected X profile and stays in the community mailbox — on refresh, on another device and
                after you log out.
              </p>
            </div>

            <div className="letter-preview-wrap">
              <span className="preview-chip">Live preview</span>
              <div className={`letter-card ${sealing ? 'is-sealing' : ''}`} aria-hidden="true">
                <span className="letter-stamp">
                  <SnowflakeIcon className="h-7 w-7" />
                  <em>NORTH POLE · 2027</em>
                </span>
                <p className="letter-dear">Dear Base,</p>
                <p className={`letter-body ${text.trim() ? '' : 'is-placeholder'}`}>
                  {text.trim() ? text : 'Your wish will appear here…'}
                </p>
                <p className="letter-sign">— {user ? user.name : 'a friend of Base'}</p>
                <span className="letter-seal">
                  <StarIcon className="h-5 w-5" />
                </span>
                <span className="letter-corner letter-corner--tl" />
                <span className="letter-corner letter-corner--br" />
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="read"
            id="panel-read"
            role="tabpanel"
            aria-labelledby="tab-read"
            className="mailbox-read"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22 }}
          >
            <div className="wishes-toolbar">
              <span>
                <strong>{wishes.length}</strong> {wishes.length === 1 ? 'letter' : 'letters'} waiting in the mailbox
              </span>
              <button type="button" className="ghost-link" onClick={() => openModal('mailbox', 'write')}>
                + Write your own wish
              </button>
            </div>
            {wishes.length === 0 ? (
              <p className="wish-empty">{wishesStatus === 'loading' ? 'Opening the mailbox…' : 'No wishes have been sealed yet — be the first.'}</p>
            ) : (
              <div className="wish-grid">
                {wishes.map((w) => (
                  <WishCard key={w.id} wish={w} fresh={w.id === justSealedId} />
                ))}
              </div>
            )}
            <p className="phase-note">Every wish is signed with the author’s connected X profile and stored for the community — no X API calls are made to read them.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  )
}
