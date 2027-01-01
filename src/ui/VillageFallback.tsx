import { useApp } from '../state/store'
import type { WebGLProblem } from '../lib/webgl'

/**
 * Static, WebGL-free village view (Phase 1.2 §20). Shown when WebGL is unavailable,
 * the renderer fails to start, or the graphics context is lost. The picture is a real
 * render of the current village; the Navigation (TopBar) and the non-3D features
 * (wishing mailbox, ornament finder, passport) keep working.
 */
export function VillageFallback({ problem, onRetry }: { problem: WebGLProblem; onRetry: () => void }) {
  const openModal = useApp((s) => s.openModal)
  const title =
    problem === 'lost'
      ? 'The 3D village paused'
      : problem === 'error'
        ? 'The 3D village couldn’t start'
        : '3D isn’t available on this device'
  const body =
    problem === 'lost'
      ? 'Your browser released the graphics context (this can happen after a tab sleeps or the GPU resets). Here is this year’s village as a picture — everything else still works.'
      : 'Your browser or device couldn’t start WebGL, the graphics technology the interactive village uses. Here is this year’s village as a picture — everything else still works.'
  return (
    <div className="fallback-village" role="region" aria-label="Based Christmas 2026 village preview">
      <picture>
        <source media="(max-width: 760px)" srcSet="/assets/fallback-village-mobile.webp" />
        <img
          className="fallback-img"
          src="/assets/fallback-village.webp"
          alt="The Based Christmas 2026 village at night: the giant Base tree crowned by a golden star, two community trees full of decorated ornaments, Santa’s sleigh and reindeer, the Base flag, snow-covered cottages and the Wishing Mailbox under the northern lights."
          draggable={false}
        />
      </picture>
      <div className="fallback-shade" aria-hidden="true" />
      <div className="fallback-snow" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i * 0.7) % 6}s`, animationDuration: `${7 + (i % 5) * 1.6}s`, fontSize: `${8 + (i % 4) * 3}px` }} />
        ))}
      </div>
      <div className="fallback-card">
        <div className="fallback-eyebrow">✦ Based Christmas 2026 · static village view</div>
        <h1 className="fallback-title">{title}</h1>
        <p className="fallback-text">{body}</p>
        <div className="fallback-actions">
          <button type="button" className="fallback-btn primary" onClick={onRetry}>
            Try 3D again
          </button>
          <button type="button" className="fallback-btn" onClick={() => openModal('mailbox', 'write')}>
            Write a wish
          </button>
          <button type="button" className="fallback-btn" onClick={() => openModal('finder')}>
            Find an ornament
          </button>
          <button type="button" className="fallback-btn" onClick={() => openModal('passport')}>
            My passport
          </button>
        </div>
        <p className="fallback-note">Tip: updating the browser or enabling hardware acceleration usually brings the interactive 3D village back.</p>
      </div>
    </div>
  )
}
