import { useEffect, useRef, useState } from 'react'
import { connectX, deleteMyData, logout } from '../lib/auth'
import { useApp } from '../state/store'
import { CheckIcon, XLogoIcon } from './icons'

/**
 * Single X identity control in the top bar:
 *   • signed out — a clean "Connect X" pill (OAuth 2.0 + PKCE from our backend);
 *   • signed in  — the stored X avatar + name; a small menu with "Update profile from X"
 *     (the ONLY way a profile is ever refreshed — one explicit X API request) and
 *     "Log out", plus a one-click "Delete my data" option.
 * Nothing here calls X directly: every request goes to our own /api/auth/* endpoints.
 */
export function AccountMenu() {
  const user = useApp((s) => s.authUser)
  const status = useApp((s) => s.authStatus)
  const showToast = useApp((s) => s.showToast)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setConfirmDelete(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // signed out (or the session lookup failed / never resolved) → one clear Connect X button
  if (!user) {
    return (
      <button
        type="button"
        className="top-btn top-btn--connect"
        onClick={() => connectX()}
        aria-label="Connect X account"
        title="Connect X to personalise your passport, wishes and ornament"
        disabled={status === 'loading' && false}
      >
        <XLogoIcon className="h-[15px] w-[15px]" />
        <span className="top-btn-label">Connect X</span>
      </button>
    )
  }

  const avatar = (
    <span className="acct-avatar" aria-hidden="true">
      <img src={user.avatarUrl} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
    </span>
  )

  const doLogout = async () => {
    if (busy) return
    setBusy(true)
    const ok = await logout()
    setBusy(false)
    setOpen(false)
    setConfirmDelete(false)
    showToast(ok ? 'Signed out of X ✓' : 'Could not sign out — please try again.', 3200)
  }

  const doDelete = async () => {
    if (busy) return
    setBusy(true)
    const ok = await deleteMyData()
    setBusy(false)
    setOpen(false)
    setConfirmDelete(false)
    showToast(ok ? 'Your X profile and sessions were deleted from Based Christmas ✓' : 'Could not delete your data — please try again.', 4200)
  }

  return (
    <div className="acct" ref={rootRef}>
      <button
        type="button"
        className={`top-btn acct-btn ${open ? 'is-on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${user.name} (@${user.username})`}
        title={`Connected to X as @${user.username}`}
      >
        {avatar}
        <span className="top-btn-label acct-name">{user.name}</span>
      </button>
      {open && (
        <div className="acct-menu" role="menu" aria-label="X account">
          <div className="acct-menu-head">
            {avatar}
            <div className="acct-menu-id">
              <strong>{user.name}</strong>
              <span>@{user.username}</span>
            </div>
          </div>
          <div className="acct-menu-meta">
            <span>Passport № {user.number}</span>
            <span>Profile saved {new Date(user.profileUpdatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            className="acct-item"
            disabled={busy}
            onClick={() => {
              setOpen(false)
              connectX({ update: true })
            }}
            title="Re-authorise with X and refresh your stored name and picture (1 profile request)"
          >
            <XLogoIcon className="h-[14px] w-[14px]" /> Update profile from X
          </button>
          <button type="button" role="menuitem" className="acct-item" disabled={busy} onClick={doLogout}>
            <CheckIcon className="h-[14px] w-[14px]" /> Log out
          </button>
          <div className="acct-divider" />
          {confirmDelete ? (
            <div className="acct-confirm">
              <p>Delete your X profile, cached picture and all sessions from Based Christmas?</p>
              <div className="acct-confirm-row">
                <button type="button" className="acct-item acct-item--danger" disabled={busy} onClick={doDelete}>
                  Yes, delete my data
                </button>
                <button type="button" className="acct-item" disabled={busy} onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" role="menuitem" className="acct-item acct-item--quiet" disabled={busy} onClick={() => setConfirmDelete(true)}>
              Delete my data
            </button>
          )}
        </div>
      )}
    </div>
  )
}
