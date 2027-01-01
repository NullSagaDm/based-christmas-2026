import { useCallback, useEffect, useMemo, useState } from 'react'
import { Scene } from './scene/Scene'
import { HUD } from './ui/HUD'
import { SceneBoundary } from './ui/SceneBoundary'
import { VillageFallback } from './ui/VillageFallback'
import { detectWebGL, isWebGLCreationError, type WebGLProblem } from './lib/webgl'
import { useApp } from './state/store'
import { initAuth } from './lib/auth'
import { loadCommunity, loadWishes } from './lib/community'
import { LegalPage, legalKindFromPath } from './ui/LegalPage'

export default function App() {
  // Simple static routes: /privacy and /terms render the legal pages (no 3D scene needed).
  const [legal] = useState(() => legalKindFromPath(window.location.pathname))
  const [ready, setReady] = useState(false)
  // Never a blank page: when WebGL is missing, the renderer fails to start or the
  // context is lost, the village is shown as a static picture and the rest of the
  // site (navigation, mailbox, finder, passport) keeps working.
  const [attempt, setAttempt] = useState(0)
  const [problem, setProblem] = useState<WebGLProblem | null>(null)
  const webglOK = useMemo(() => detectWebGL(), [attempt])

  useEffect(() => {
    // Optional URL overrides: ?quality=high|low pins render quality (used for QA screenshots).
    const params = new URLSearchParams(window.location.search)
    const q = params.get('quality')
    if (q === 'high' || q === 'low') useApp.getState().setQuality(q, true)
    else if (window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 820) useApp.getState().setQuality('low')

    // X authentication: read the local session once (never calls the X API)
    if (!legal) {
      initAuth()
      // persistent community data (ornaments, tree statistics, wishes) — database reads only
      void loadCommunity()
      void loadWishes()
    }

    let cancelled = false
    const done = () => {
      if (!cancelled) setReady(true)
    }
    const timer = window.setTimeout(done, 1500)
    document.fonts?.ready.then(done).catch(done)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [legal])

  const onSceneError = useCallback((error: Error) => {
    console.warn('[app] 3D scene error:', error.message)
    setProblem(isWebGLCreationError(error) ? 'error' : 'error')
  }, [])
  const onContextLost = useCallback(() => setProblem('lost'), [])
  const retry = useCallback(() => {
    // If the probe still fails, stay in the static view and re-check on the next click.
    setAttempt((n) => n + 1)
    setProblem(null)
    useApp.getState().showToast('Trying the 3D village again…', 1800)
  }, [])

  const activeProblem: WebGLProblem | null = webglOK ? problem : 'unavailable'
  const show3D = ready && webglOK && !problem

  if (legal) return <LegalPage kind={legal} />

  return (
    <div className="app-root">
      {!ready ? (
        <div className="boot-veil" aria-hidden="true">
          <span className="boot-star">✦</span>
        </div>
      ) : show3D ? (
        <>
          <SceneBoundary key={attempt} onError={onSceneError}>
            <Scene onContextLost={onContextLost} />
          </SceneBoundary>
          <HUD />
        </>
      ) : (
        <>
          <VillageFallback problem={activeProblem ?? 'unavailable'} onRetry={retry} />
          <HUD fallback />
        </>
      )}
    </div>
  )
}
