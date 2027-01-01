import { useEffect, useRef, useState } from 'react'
import { Modal } from './Modal'
import { OrnamentPreview } from './OrnamentPreview'
import { useApp } from '../state/store'
import { RIBBON_COLORS } from '../data/sampleAvatars'
import { connectX } from '../lib/auth'
import { hangOrnament, type CommunityOrnament } from '../lib/community'
import { TREES } from '../data/trees'
import { selectCommunityOrnament } from './focusOrnament'
import { CheckIcon, PlusIcon, SparkleIcon, XLogoIcon } from './icons'

/** The ribbon is always Base Blue now — the visitor only confirms. */
const BASE_BLUE = RIBBON_COLORS.find((r) => r.id === 'base') ?? { id: 'base', label: 'Base Blue', ribbon: '#3f7bff', bow: '#bfe0ff' }

/** Exact success messages (featured recognition and new community member). */
const MSG_ALREADY = "You're already part of our Christmas tree! Merry Christmas!"
const MSG_NEW = "You're now part of Based Christmas 2026!"

interface HangOutcomeState {
  outcome: 'new' | 'featured' | 'existing'
  message: string
  ornament: CommunityOrnament
}

function treeNameOf(treeId: string): string {
  return TREES.find((t) => t.id === treeId)?.name ?? 'The Base Tree'
}

/**
 * "Hang your face on the tree" — one-step, persistent, database-backed.
 *
 * • Requires a connected X account: the stored name, username and profile picture are used
 *   automatically (no sample avatars, no upload, no editable fields, no ribbon picker).
 * • On click the browser sends NO identity data: POST /api/ornament/hang validates the
 *   HttpOnly session cookie and works from the stored profile only — the X API is never called.
 * • Curated featured members are recognised by their verified X identity (or curated username
 *   mapping): their existing ornament is linked to the account, no new ornament or slot is
 *   created, the camera flies to it and the message is MSG_ALREADY.
 * • New community members receive the next free validated slot across the three village trees
 *   (atomic, one ornament per X account), the picture is replaced by their real X profile
 *   picture, the allocation is stored permanently and the message is MSG_NEW.
 */
export function AddOrnamentModal() {
  const open = useApp((s) => s.modal === 'ornament')
  const closeModal = useApp((s) => s.closeModal)
  const user = useApp((s) => s.authUser)
  const communityOrnaments = useApp((s) => s.communityOrnaments)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<HangOutcomeState | null>(null)
  // synchronous guard: a double click / double tap can never send two requests
  const busyRef = useRef(false)

  // the account's persisted ornament (one per X user ID)
  const mine = user ? communityOrnaments.find((o) => o.userId === user.id) : undefined

  // leaving the modal clears the success view so the next visit starts fresh
  useEffect(() => {
    if (!open) setResult(null)
  }, [open])

  // identity changed (logout / another account): never show a stale result
  useEffect(() => {
    setResult(null)
  }, [user?.id])

  const showOnTree = (id: string) => {
    selectCommunityOrnament(id, true)
  }

  const hang = async () => {
    if (busyRef.current) return
    const st = useApp.getState()
    if (!st.authUser) return
    busyRef.current = true
    setBusy(true)
    try {
      const res = await hangOrnament()
      if (res.status === 401) {
        const cur = useApp.getState()
        cur.setAuth(null, 'ready')
        cur.showToast('Your X session has ended — connect X again to hang your ornament.', 4600)
        return
      }
      if (res.status === 409) {
        useApp.getState().showToast('Every spot on the three Christmas trees is taken.', 4600)
        return
      }
      const data = res.data
      if (!data || !data.ornament) throw new Error('bad response')
      const message = data.outcome === 'new' ? MSG_NEW : MSG_ALREADY
      setResult({ outcome: data.outcome, message, ornament: data.ornament })
      // camera glides to the (new or existing) ornament and highlights it with the profile panel;
      // the modal stays open just long enough to show the exact success message
      selectCommunityOrnament(data.ornament.id, false)
      useApp.getState().showToast(message, 6000)
    } catch {
      useApp.getState().showToast('Could not hang your ornament right now — please try again.', 4200)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const header = (
    <div className="modal-head">
      <div className="modal-eyebrow">
        <SparkleIcon className="h-4 w-4" /> Add your ornament
      </div>
      <h2 className="modal-title">Hang your face on the tree</h2>
      <p className="modal-sub">
        Become part of Based Christmas 2026. Your X profile picture will hang on our Christmas tree alongside the Base community.
      </p>
    </div>
  )

  return (
    <Modal open={open} onClose={closeModal} label="Hang your face on the tree" size="md" header={header}>
      {user ? (
        result ? (
          <div className="ornament-confirm ornament-confirm--success" role="status" aria-live="polite">
            <div className="ornament-confirm-stage">
              <OrnamentPreview avatar={result.ornament.avatarUrl || user.avatarUrl} ribbon={result.ornament.ribbon} bow={result.ornament.bow} className="ornament-confirm-svg" />
            </div>
            <div className="ornament-confirm-id">
              <strong>{result.ornament.name}</strong>
              <span>@{result.ornament.username}</span>
            </div>
            <p className="ornament-confirm-message">
              <CheckIcon className="h-[20px] w-[20px]" /> {result.message}
            </p>
            <button type="button" className="primary-btn ornament-confirm-cta" onClick={() => showOnTree(result.ornament.id)}>
              See it on the tree →
            </button>
            <p className="ornament-confirm-note">
              {result.outcome === 'new'
                ? `Your ornament hangs permanently on ${treeNameOf(result.ornament.treeId)} — one ornament per X account, saved with your profile.`
                : 'Your ornament was already waiting on the tree and is now linked to your X account.'}
            </p>
          </div>
        ) : (
          <div className="ornament-confirm">
            <div className="ornament-confirm-stage">
              <OrnamentPreview avatar={user.avatarUrl} ribbon={BASE_BLUE.ribbon} bow={BASE_BLUE.bow} className="ornament-confirm-svg" />
            </div>
            {/* read-only identity straight from the connected X account */}
            <div className="ornament-confirm-id">
              <strong>{user.name}</strong>
              <span>@{user.username}</span>
            </div>
            {mine ? (
              <>
                <p className="ornament-confirm-message">
                  <CheckIcon className="h-[20px] w-[20px]" /> {MSG_ALREADY}
                </p>
                <button type="button" className="primary-btn ornament-confirm-cta" onClick={() => showOnTree(mine.id)}>
                  Show it on the tree →
                </button>
                <p className="ornament-confirm-note">Your ornament hangs permanently on {treeNameOf(mine.treeId)} — one ornament per X account.</p>
              </>
            ) : (
              <>
                <button type="button" className="primary-btn ornament-confirm-cta" onClick={() => void hang()} disabled={busy}>
                  {busy ? (
                    <>
                      <span className="btn-spinner" aria-hidden="true" /> Hanging your ornament…
                    </>
                  ) : (
                    <>
                      <PlusIcon className="h-[18px] w-[18px]" /> Hang it on the tree
                    </>
                  )}
                </button>
                <p className="ornament-confirm-note">
                  One ornament per X account. It is saved with your profile and stays on the tree after refresh or logout — featured community members
                  are recognised automatically, and no X API requests are made.
                </p>
              </>
            )}
          </div>
        )
      ) : (
        <div className="ornament-confirm ornament-confirm--guest">
          <p className="ornament-confirm-note">
            Connect your X account and your profile picture, name and username are filled in automatically — no uploads, no forms.
          </p>
          <button type="button" className="primary-btn ornament-confirm-cta" onClick={() => connectX()}>
            <XLogoIcon className="h-[17px] w-[17px]" /> Connect X to continue
          </button>
          <p className="ornament-confirm-note">Sign-in only reads your public profile (name, username and profile picture). Nothing is posted to X.</p>
        </div>
      )}
    </Modal>
  )
}
