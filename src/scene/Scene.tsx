import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { useApp } from '../state/store'
import { ANCHORS } from '../lib/anchors'
import { DESKTOP_LOW_DPR, detectRenderBudget, nextLowerDpr, type RenderBudget } from '../lib/renderBudget'
import { Sky } from './Sky'
import { Snowfall } from './Snowfall'
import { Ground } from './Ground'
import { Trees } from './Trees'
import { TreeOrnaments } from './Ornaments'
import { Gifts } from './Gifts'
import { Characters } from './Characters'
import { Mailbox } from './Mailbox'
import { Props } from './Props'
import { VillageExtras } from './VillageExtras'
import { BaseFlag } from './BaseFlag'
import { Fireworks } from './Fireworks'
import { SantaScene } from './SantaScene'
import { Cottages } from './Cottages'
import { CameraRig } from './CameraRig'
import { OrnamentPicker } from './OrnamentPicker'

/**
 * Warm golden festive lighting against a soft blue winter night:
 *  • a restrained cool hemisphere + moonlight (the only shadow caster, soft PCF) model the snow,
 *    with a warm-neutral ground bounce so the clearing stays golden instead of purple,
 *  • a cold blue wash from behind keeps the forest and mountains cool, while the village gets its
 *    warmth from local golden pools: the trees, the path lamps, the gate, the market, the campfire
 *    and the cottage windows (all decals + point lights),
 *  • the front-right key light is kept gentle so the snow stays coloured instead of blowing out white.
 */
function SceneLighting({ shadowsOn, shadowSize }: { shadowsOn: boolean; shadowSize: number }) {
  return (
    <>
      <hemisphereLight args={['#8fa0e6', '#5b4638', 0.46]} />
      {/* cool moonlight with soft shadows */}
      <directionalLight
        position={[-24, 36, 18]}
        intensity={0.66}
        color="#9fb9ff"
        castShadow={shadowsOn}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
        shadow-radius={4}
      />
      {/* cold blue wash from behind the village: the forest reads blue against the golden clearing */}
      <directionalLight position={[-8, 18, -34]} intensity={0.36} color="#5a88ff" />
      {/* warm golden key/fill from the front-right — kept gentle so the snow keeps its colour */}
      <directionalLight position={[16, 12, 26]} intensity={0.84} color="#ffc78f" />
      {/* soft rim from behind-left for silhouettes */}
      <directionalLight position={[-18, 14, -22]} intensity={0.26} color="#ffb98a" />
      {/* warm pools of light over the village (kept few: each real-time light costs every fragment on software GPUs) */}
      <pointLight position={[0, 7.2, 8.8]} intensity={88} distance={34} decay={2} color="#ffa648" />
      <pointLight position={[0, 2.0, 5.6]} intensity={28} distance={16} decay={2} color="#ffb458" />
      <pointLight position={[ANCHORS.santa.pos[0] + 0.4, 2.8, ANCHORS.santa.pos[2] + 2.2]} intensity={28} distance={15} decay={2} color="#ffb258" />
      <pointLight position={[5.5, 3.4, 13.5]} intensity={36} distance={22} decay={2} color="#ffae58" />
    </>
  )
}

function EnvIntensity() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.environmentIntensity = 0.35
  }, [scene])
  return null
}

/** Small debug/test handle (mirrors the __museum convention used in QA). */
function DebugBridge() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).__bc = { gl, scene, camera, useApp, invalidate }
  }, [gl, scene, camera, invalidate])
  return null
}

/**
 * Watches the MEASURED frame rate and protects it without starting blurry:
 *  • high tier (unchanged): steps the whole scene down to the "low" tier once if the rate stays
 *    below 23 fps after the first seconds;
 *  • mobile low tier: the scene starts at the device's render budget (see lib/renderBudget) and
 *    this governor lowers the renderer's pixel ratio in 0.25 steps — never below 1× CSS pixels —
 *    only after two consecutive 3-second windows measure below 24 fps. It never scales back up,
 *    so the resolution cannot oscillate. Real frame gaps count as slow frames (a struggling
 *    device must still be detected); only a hidden tab or a gap over 5 s (tab sleep, process
 *    suspension, GC pause) restarts the window instead of counting as slow frames.
 */
function AutoQuality({ adaptive, onStepDown }: { adaptive: boolean; onStepDown: () => void }) {
  const acc = useRef({ warm: 0, total: 0, totalCount: 0, winTime: 0, winCount: 0, highChecked: false, slow: 0 })
  useFrame((_, delta) => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('still') === '1') return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const s = acc.current
    const st = useApp.getState()
    // a gap over 5 s means the tab slept or the process was suspended: restart the window
    if (delta > 5) {
      s.winTime = 0
      s.winCount = 0
      s.slow = 0
      return
    }
    const dt = Math.min(delta, 5)
    s.warm += dt
    if (s.warm < 2.5) return
    s.total += dt
    s.totalCount++
    s.winTime += dt
    s.winCount++
    if (!s.highChecked && s.total >= 6) {
      s.highChecked = true
      const fps = s.totalCount / Math.max(0.001, s.total)
      if (fps < 23 && !st.qualityPinned && st.quality === 'high') {
        st.setQuality('low')
        s.winTime = 0
        s.winCount = 0
        s.slow = 0
        return
      }
    }
    if (s.winTime >= 3) {
      const fps = s.winCount / s.winTime
      s.winTime = 0
      s.winCount = 0
      if (!adaptive) {
        s.slow = 0
        return
      }
      if (fps < 24) {
        s.slow++
        if (s.slow >= 2) {
          s.slow = 0
          onStepDown()
        }
      } else {
        s.slow = 0
      }
    }
  })
  return null
}

export function Scene({ onContextLost }: { onContextLost?: () => void } = {}) {
  const quality = useApp((s) => s.quality)
  const qualityPinned = useApp((s) => s.qualityPinned)
  const budget: RenderBudget = useMemo(() => detectRenderBudget(), [])
  const params = new URLSearchParams(window.location.search)
  const scaleParam = Number(params.get('scale'))
  const scale = Number.isFinite(scaleParam) && scaleParam > 0.3 && scaleParam <= 2 ? scaleParam : 1
  const still = params.get('still') === '1'
  const shadowsOn = quality === 'high' && params.get('shadow') !== '0'
  const shadowSize = scale < 0.85 ? 512 : 1024
  // Pixel-ratio ceiling: desktop high is [1, 1.75] (unchanged); the mobile low tier follows the
  // device budget (up to 2×, never above the display's own DPR) and can be stepped down live by
  // AutoQuality if frames get slow; desktop low keeps its original [0.8, 1.15] bounds.
  const defaultLowCap = budget.mobile ? budget.maxDpr : DESKTOP_LOW_DPR[1]
  const [dprCap, setDprCap] = useState(() => (quality === 'high' ? 1.75 : defaultLowCap))
  useEffect(() => {
    setDprCap(quality === 'high' ? 1.75 : defaultLowCap)
  }, [quality, defaultLowCap])
  const stepDownDpr = useCallback(() => setDprCap((c) => nextLowerDpr(c, budget.minDpr)), [budget])
  const adaptiveDpr = budget.mobile && quality === 'low' && !qualityPinned && scale === 1 && dprCap > budget.minDpr
  let dpr: number | [number, number]
  if (scale !== 1) dpr = quality === 'high' ? scale : 0.85 * scale
  else if (quality === 'high') dpr = [1, Math.min(1.75, Math.max(1, dprCap))]
  else if (budget.mobile) dpr = [budget.minDpr, Math.min(budget.maxDpr, Math.max(budget.minDpr, dprCap))]
  else dpr = [DESKTOP_LOW_DPR[0], Math.min(DESKTOP_LOW_DPR[1], Math.max(DESKTOP_LOW_DPR[0], dprCap))]
  return (
    <Canvas
      frameloop={still ? 'demand' : 'always'}
      shadows={shadowsOn ? { type: THREE.PCFSoftShadowMap } : false}
      dpr={dpr}
      camera={{ fov: 40, near: 0.1, far: 460, position: [0.5, 6.6, 29.2] }}
      // MSAA stays on for the mobile tier as well: character sprites are alpha-cutout quads and
      // crisp outlines need antialiased edges (the old mobile tier rendered them aliased at 1.15×).
      gl={{ antialias: quality === 'high' || (budget.mobile && budget.antialias), powerPreference: 'high-performance', alpha: false, stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
        gl.outputColorSpace = THREE.SRGBColorSpace
        // Phase 1.2 §20: a lost graphics context swaps the scene for the static village view
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          onContextLost?.()
        })
      }}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      aria-label="Based Christmas 2026 — interactive 3D Christmas world"
    >
      <color attach="background" args={['#0a1636']} />
      <fogExp2 attach="fog" args={['#17264f', 0.0052]} />
      <Suspense fallback={null}>
        {/* Procedural studio lighting for glass / gold reflections — no external HDR */}
        <Environment resolution={quality === 'high' ? 256 : 64} frames={1}>
          <Lightformer form="rect" intensity={2.2} color="#a9c8ff" scale={[34, 14, 1]} position={[0, 16, -20]} rotation={[0.4, 0, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#5a86ff" scale={[26, 10, 1]} position={[-22, 8, 10]} rotation={[0, 1.1, 0]} />
          <Lightformer form="rect" intensity={2.2} color="#ffd694" scale={[22, 9, 1]} position={[18, 6, 12]} rotation={[0, -1.0, 0]} />
          <Lightformer form="ring" intensity={2.0} color="#fff1d2" scale={[10, 10, 1]} position={[0, 28, 4]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="circle" intensity={1.6} color="#ffe6c0" scale={[5, 5, 1]} position={[-14, 20, 16]} />
          <Lightformer form="rect" intensity={0.7} color="#3a4fc0" scale={[40, 30, 1]} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </Environment>
        <EnvIntensity />
        <SceneLighting shadowsOn={shadowsOn} shadowSize={shadowSize} />
        <Sky />
        <Ground />
        <Trees />
        <TreeOrnaments />
        <Gifts />
        <Characters />
        <SantaScene />
        <Cottages />
        <Mailbox />
        <Props />
        <VillageExtras />
        <BaseFlag />
        <Fireworks />
        <Snowfall />
        <CameraRig />
        <OrnamentPicker />
        <AutoQuality adaptive={adaptiveDpr} onStepDown={stepDownDpr} />
        <DebugBridge />
      </Suspense>
    </Canvas>
  )
}
