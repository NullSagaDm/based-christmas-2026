import { useEffect, useMemo, useState } from 'react'
import { Modal } from './Modal'
import { useApp } from '../state/store'
import { PASSPORT_EDITION, SAMPLE_PASSPORT, type PassportIdentity } from '../data/passport'
import { downloadDataUrl, renderPassportPng } from '../lib/passportCanvas'
import { connectX } from '../lib/auth'
import { DownloadIcon, PassportIcon, StarIcon, XLogoIcon } from './icons'

/**
 * Exact post text offered in the X composer for "Share on X".
 * Sharing is always user-initiated: nothing is posted automatically, no image is attached
 * or downloaded by this button, no write scope is requested and no X API credit is spent —
 * a new tab opens on https://x.com/intent/tweet pre-filled with the text and the visitor
 * manually attaches their previously downloaded Passport PNG and publishes the post.
 */
export const PASSPORT_SHARE_TEXT = [
  'Just got my Christmas 2026 Passport on @base 🎄💙',
  '',
  'A little piece of Christmas magic celebrating the builders, creators and community that make Base feel like home.',
  '',
  'Come celebrate with us and claim your own Christmas Passport!',
  '',
  'Built by @null_saga',
  '',
  'https://basedchristmas.fun',
].join('\n')

/** X web composer intent in a new tab, pre-filled with the post text (no account access, no API call, no image). */
export function passportShareIntentUrl(text: string = PASSPORT_SHARE_TEXT): string {
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`
}

/**
 * Christmas Passport — the modal previews the exact high-resolution PNG artwork
 * produced by `renderPassportPng` (what you see is what you share on X).
 *
 * Identity: when the visitor is connected to X, the passport is personalised with
 * their stored X display name, username, profile picture (served same-origin from our
 * avatar cache so the canvas export stays clean) and their permanent, unique passport
 * number. Otherwise the sample passport is shown and a Connect X button is offered.
 * Opening the passport never calls the X API: it only reads the local session.
 */
export function PassportModal() {
  const open = useApp((s) => s.modal === 'passport')
  const closeModal = useApp((s) => s.closeModal)
  const showToast = useApp((s) => s.showToast)
  const user = useApp((s) => s.authUser)
  const authStatus = useApp((s) => s.authStatus)
  const [png, setPng] = useState<{ key: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const id: PassportIdentity = useMemo(
    () =>
      user
        ? {
            name: user.name,
            handle: `@${user.username}`,
            number: user.number,
            edition: PASSPORT_EDITION,
            avatar: user.avatarUrl,
          }
        : SAMPLE_PASSPORT,
    [user],
  )
  const idKey = `${user ? user.id : 'sample'}|${id.name}|${id.handle}|${id.number}|${id.avatar}`
  const current = png && png.key === idKey ? png.url : null

  // Render the artwork when the modal opens or when the connected identity changes (cached per identity).
  useEffect(() => {
    if (!open || current) return
    let alive = true
    setBusy(true)
    renderPassportPng(id)
      .then((url) => {
        if (alive) setPng({ key: idKey, url })
      })
      .catch(() => {
        if (alive) showToast('Could not render the passport artwork in this browser.')
      })
      .finally(() => {
        if (alive) setBusy(false)
      })
    return () => {
      alive = false
    }
  }, [open, current, id, idKey, showToast])

  const download = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      const url = current ?? (await renderPassportPng(id))
      if (!current) setPng({ key: idKey, url })
      downloadDataUrl(url, `based-christmas-2026-passport-${id.number}.png`)
      showToast('Passport downloaded as a PNG ✦')
    } catch {
      showToast('Could not generate the passport image in this browser.')
    } finally {
      setDownloading(false)
    }
  }

  // Share on X: only opens the X composer in a new tab with the prefilled text.
  // No native sharing, no file attachment, no image generation/upload/download.
  const share = () => {
    const a = document.createElement('a')
    a.href = passportShareIntentUrl()
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const header = (
    <div className="modal-head">
      <div className="modal-eyebrow">
        <PassportIcon className="h-4 w-4" /> Christmas passport
      </div>
      <h2 className="modal-title">Your Christmas Passport</h2>
      <p className="modal-sub">A festive collectible for everyone who spent Christmas on Base — previewed exactly as the PNG you download.</p>
    </div>
  )

  return (
    <Modal open={open} onClose={closeModal} label="Christmas Passport" size="xl" header={header}>
      <div className="passport-stage">
        <figure className="passport-sheet">
          {current ? (
            <img
              key={idKey}
              src={current}
              width={1680}
              height={1100}
              alt={`${user ? '' : 'Sample '}Christmas Passport for ${id.name} (${id.handle}), passport number ${id.number}, ${id.edition}`}
              draggable={false}
            />
          ) : (
            <div className="passport-sheet-loading" role="status" aria-live="polite">
              <span className="btn-spinner" aria-hidden="true" /> Illustrating your passport…
            </div>
          )}
          <figcaption className="sr-only">
            Open Christmas passport book: profile picture, name {id.name}, X username {id.handle}, passport number {id.number}, {id.edition},
            illustrated Christmas village scene and festive stamps.
          </figcaption>
        </figure>

        <div className="passport-toolbar">
          <button type="button" className="primary-btn" onClick={download} disabled={busy || downloading}>
            {downloading ? (
              <>
                <span className="btn-spinner" aria-hidden="true" /> Preparing PNG…
              </>
            ) : (
              <>
                <DownloadIcon className="h-[18px] w-[18px]" /> Download passport PNG
              </>
            )}
          </button>
          <button
            type="button"
            className="ghost-btn"
            onClick={share}
            title="Opens X in a new tab with the post text ready — attach your downloaded Passport PNG and post it yourself"
            aria-label="Share your Christmas Passport on X — opens x.com/intent/tweet in a new tab with the post text pre-filled; you attach your PNG and publish it yourself"
          >
            <XLogoIcon className="h-[16px] w-[16px]" /> Share on X
          </button>
          {user ? (
            <span className="passport-user-chip">
              <span className="acct-avatar acct-avatar--sm" aria-hidden="true">
                <img src={user.avatarUrl} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
              </span>
              <span>
                <strong>{user.name}</strong> · @{user.username} · № {user.number}
              </span>
            </span>
          ) : authStatus === 'loading' ? (
            <span className="passport-sample-chip">
              <span className="btn-spinner" aria-hidden="true" /> Checking your X session…
            </span>
          ) : (
            <>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => connectX()}
                title="Sign in with X to personalise this passport — your name, username, picture and permanent number"
              >
                <XLogoIcon className="h-[16px] w-[16px]" /> Connect X to personalise
              </button>
              <span className="passport-sample-chip">
                <StarIcon className="h-3.5 w-3.5" /> Sample passport preview
              </span>
            </>
          )}
        </div>
        <p className="phase-note">
          {user ? (
            <>
              Personalised from your connected X profile — only your display name, username and profile picture are used, and your passport number{' '}
              <strong>{user.number}</strong> is permanent for this account. The downloaded PNG is 1680 × 1100 px and is generated entirely in your
              browser. A passport never includes a wallet address.
            </>
          ) : (
            <>
              A sample identity is shown until you connect X. The downloaded PNG is 1680 × 1100 px and is generated entirely in your browser. Once
              connected, your passport is generated from your X profile — a passport never includes a wallet address.
            </>
          )}
        </p>
      </div>
    </Modal>
  )
}
