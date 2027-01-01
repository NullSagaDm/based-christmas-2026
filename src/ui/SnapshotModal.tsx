import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { OrnamentGallery } from './OrnamentGallery'
import { useApp } from '../state/store'
import { downloadDataUrl } from '../lib/passportCanvas'
import { TREE_GROUPS, FEATURED_MEMBER_COUNT } from '../data/registry'
import { selectCommunityOrnament } from './focusOrnament'
import { CameraIcon, CheckIcon, DownloadIcon, GalleryIcon, XLogoIcon } from './icons'
import { connectX } from '../lib/auth'

const POSTER_URL = '/assets/snapshot-preview.webp'
const PANO_W = 3000
const PANO_H = 1600

const INCLUDED = [
  'The main Base Christmas tree',
  `All ${TREE_GROUPS.length} village trees`,
  `${FEATURED_MEMBER_COUNT} featured community members and every community member who hung an ornament`,
  'All 32 original community characters',
  'Santa Claus, the sleigh and three reindeer',
  'Christmas gifts, cottages, mailbox & the whole village',
]

export function SnapshotModal() {
  const open = useApp((s) => s.modal === 'snapshot')
  const closeModal = useApp((s) => s.closeModal)
  const snapshotImage = useApp((s) => s.snapshotImage)
  const requestSnapshot = useApp((s) => s.requestSnapshot)
  const showToast = useApp((s) => s.showToast)
  const user = useApp((s) => s.authUser)
  const ornamentCount = useApp((s) => FEATURED_MEMBER_COUNT + s.communityOrnaments.filter((o) => o.status === 'community').length)
  const [capturing, setCapturing] = useState(false)
  const [posterError, setPosterError] = useState(false)

  useEffect(() => {
    if (!snapshotImage) return
    setCapturing(false)
  }, [snapshotImage])

  useEffect(() => {
    if (!capturing) return
    const t = window.setTimeout(() => {
      setCapturing(false)
      showToast('Snapshot capture took too long on this device — try again.', 4200)
    }, 12000)
    return () => window.clearTimeout(t)
  }, [capturing, showToast])

  const capture = () => {
    setCapturing(true)
    requestSnapshot()
    window.setTimeout(() => {
      if (useApp.getState().snapshotImage) showToast(`High-resolution panoramic snapshot captured (${PANO_W} × ${PANO_H} px) ✦`, 4200)
    }, 1500)
  }

  const downloadLive = () => {
    if (!snapshotImage) return
    downloadDataUrl(snapshotImage, 'based-christmas-2026-snapshot-panorama.png')
  }

  const header = (
    <div className="modal-head">
      <div className="modal-eyebrow">
        <CameraIcon className="h-4 w-4" /> Christmas snapshot
      </div>
      <h2 className="modal-title">The December 25 Snapshot</h2>
      <p className="modal-sub">A wide panoramic portrait of the whole Christmas village — the main Base Tree, every community tree, every ornament, the community, Santa and the reindeer.</p>
    </div>
  )

  return (
    <Modal open={open} onClose={closeModal} label="Christmas Snapshot preview" size="xl" header={header}>
      <div className="snapshot-stage">
        <figure className="snapshot-frame snapshot-frame--pano">
          {snapshotImage ? (
            <img src={snapshotImage} alt="High-resolution panoramic snapshot captured from the village" draggable={false} />
          ) : posterError ? (
            <div className="snapshot-placeholder">
              <p>The preview poster is not generated yet — press “Capture live snapshot” to render the village from the panoramic angle.</p>
            </div>
          ) : (
            <img src={POSTER_URL} alt="Preview of the December 25, 2026 Based Christmas village snapshot" draggable={false} onError={() => setPosterError(true)} />
          )}
          <figcaption>
            {snapshotImage ? `Live panoramic capture — ${PANO_W} × ${PANO_H} px PNG · taken just now` : 'Preview poster — the wide panoramic snapshot angle · December 25, 2026'}
          </figcaption>
        </figure>

        <ul className="snapshot-included" aria-label="Included in the snapshot">
          {INCLUDED.map((item) => (
            <li key={item}>
              <CheckIcon className="h-3.5 w-3.5" /> {item}
            </li>
          ))}
        </ul>

        <div className="snapshot-actions">
          <button type="button" className="primary-btn" onClick={capture} disabled={capturing}>
            {capturing ? (
              <>
                <span className="btn-spinner" aria-hidden="true" /> Rendering high-res snapshot…
              </>
            ) : (
              <>
                <CameraIcon className="h-[18px] w-[18px]" /> Capture live snapshot
              </>
            )}
          </button>
          {snapshotImage ? (
            <button type="button" className="ghost-btn" onClick={downloadLive}>
              <DownloadIcon className="h-[16px] w-[16px]" /> Download captured PNG
            </button>
          ) : (
            <a className="ghost-btn" href={POSTER_URL} download="based-christmas-2026-snapshot-preview.webp">
              <DownloadIcon className="h-[16px] w-[16px]" /> Download preview poster
            </a>
          )}
        </div>

        <div className="snapshot-identity">
          {user ? (
            <>
              <span className="acct-avatar acct-avatar--sm" aria-hidden="true">
                <img src={user.avatarUrl} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
              </span>
              <span>
                Signed in as <strong>{user.name}</strong> · @{user.username} · Passport № {user.number}
              </span>
            </>
          ) : (
            <>
              <span>Sign in with X so your name and profile picture are ready for your Christmas keepsake.</span>
              <button type="button" className="ghost-btn ghost-btn--sm" onClick={() => connectX()}>
                <XLogoIcon className="h-[14px] w-[14px]" /> Connect X
              </button>
            </>
          )}
        </div>

        <aside className="snapshot-gallery-callout">
          <GalleryIcon className="h-[18px] w-[18px]" />
          <p>
            <strong>One image, {ornamentCount} faces.</strong> In a single panorama thousands of profile pictures can never all stay legible — so the
            snapshot is paired with the zoomable ornament gallery below. Zoom in to read every face, filter by tree, or click any ornament to fly the
            camera straight to it in the 3D village.
          </p>
        </aside>

        <OrnamentGallery embedded onPick={(id) => selectCommunityOrnament(id)} />

        <div className="snapshot-how">
          <h3>How the snapshot will work</h3>
          <ul>
            <li>On December 25, 2026 the complete village — every populated tree, ornament, character, Santa and sleigh — is frozen into one permanent, immutable artwork.</li>
            <li>
              The capture pipeline renders a high-resolution panoramic image off-screen ({PANO_W} × {PANO_H} px and beyond) and pairs it with an ornament gallery
              index so each registered profile picture stays findable.
            </li>
            <li>
              The artwork and a searchable ornament index are kept together so every registered profile picture stays findable.
            </li>
            <li>
              <strong>No blockchain transaction.</strong> The snapshot only renders and downloads a local PNG from your browser; nothing is minted or
              registered onchain.
            </li>
          </ul>
        </div>
        <p className="phase-note">
          No NFT contract, no minting and no onchain metadata exists. Every ornament shown is a real featured member or a community member stored in the database.
        </p>
      </div>
    </Modal>
  )
}
