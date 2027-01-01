// Optional background audio, enabled only when the operator supplies a track URL.
export const TRACK_URL = import.meta.env.VITE_BACKGROUND_AUDIO_URL as string | undefined

const FADE_IN = 1.5 // seconds — master fade-in when the music is switched on
const FADE_OUT = 0.9 // seconds — master fade-out when the music is switched off
const SEAM = 1.8 // seconds — loop crossfade (fade-out of a pass + fade-in of the next)
const TAIL_DB = -46 // trailing-tail threshold used to find where the music ends
const TAIL_PAD = 0.35 // seconds kept after the last audible tail before looping
const LOOKAHEAD = 2.5 // seconds — how far ahead loop passes are scheduled

type Voice = { src: AudioBufferSourceNode; out: GainNode }

/** Find where the music ends (ignoring the silent reverb tail) for a tight, gapless loop. */
function findLoopEnd(buffer: AudioBuffer): number {
  const sr = buffer.sampleRate
  const len = buffer.length
  const win = Math.max(1, Math.floor(sr * 0.05))
  const chans: Float32Array[] = []
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c))
  const threshold = Math.pow(10, TAIL_DB / 20)
  let lastLoud = len - 1
  for (let end = len; end > 0; end -= win) {
    const start = Math.max(0, end - win)
    let sum = 0
    let count = 0
    for (const data of chans) {
      for (let i = start; i < end; i++) {
        const v = data[i]
        sum += v * v
        count++
      }
    }
    if (count > 0 && Math.sqrt(sum / count) > threshold) {
      lastLoud = end
      break
    }
  }
  const end = Math.min(buffer.duration, lastLoud / sr + TAIL_PAD)
  return end > SEAM * 2 + 1 ? end : buffer.duration
}

class MusicEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buffer: AudioBuffer | null = null
  private loading: Promise<AudioBuffer | null> | null = null
  private loopEnd = 0
  private seam = SEAM
  private running = false
  private voices = new Set<Voice>()
  private pumpTimer: number | null = null
  private stopTimer: number | null = null
  private nextStart = 0

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(this.ctx.destination)
    } catch {
      this.ctx = null
      this.master = null
    }
    return this.ctx
  }

  private load(): Promise<AudioBuffer | null> {
    if (this.buffer) return Promise.resolve(this.buffer)
    if (this.loading) return this.loading
    const ctx = this.ctx
    if (!ctx || !TRACK_URL) return Promise.resolve(null)
    this.loading = fetch(TRACK_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((data) => ctx.decodeAudioData(data))
      .then((buf) => {
        this.buffer = buf
        this.loopEnd = findLoopEnd(buf)
        this.seam = Math.min(SEAM, Math.max(0.05, this.loopEnd * 0.1))
        this.loading = null
        return buf
      })
      .catch(() => {
        this.loading = null
        return null
      })
    return this.loading
  }

  private rampMaster(target: number, seconds: number) {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const now = ctx.currentTime
    const g = master.gain
    g.cancelScheduledValues(now)
    g.setValueAtTime(g.value, now)
    g.linearRampToValueAtTime(target, now + seconds)
  }

  /** Schedule one pass of the track: equal-power fade-in at its start, fade-out at its end. */
  private schedulePass(when: number) {
    const ctx = this.ctx
    const master = this.master
    const buffer = this.buffer
    if (!ctx || !master || !buffer) return
    const loopEnd = this.loopEnd
    const seam = this.seam
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const out = ctx.createGain()
    // One gain curve covering the whole pass: sin ease-in over the first `seam`
    // seconds, unity in the middle, cos ease-out over the last `seam` seconds.
    const N = 2048
    const curve = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * loopEnd
      if (t < seam) curve[i] = Math.sin((t / seam) * (Math.PI / 2))
      else if (t > loopEnd - seam) curve[i] = Math.cos(((t - (loopEnd - seam)) / seam) * (Math.PI / 2))
      else curve[i] = 1
    }
    out.gain.setValueCurveAtTime(curve, when, loopEnd)
    src.connect(out).connect(master)
    const voice: Voice = { src, out }
    this.voices.add(voice)
    src.onended = () => {
      this.voices.delete(voice)
      try {
        src.disconnect()
      } catch {
        /* already disconnected */
      }
      try {
        out.disconnect()
      } catch {
        /* already disconnected */
      }
    }
    src.start(when, 0, loopEnd)
  }

  /** Keep the next loop pass scheduled before the current one reaches its fade-out. */
  private pump = () => {
    const ctx = this.ctx
    if (!ctx || !this.running || !this.buffer) return
    const period = Math.max(0.1, this.loopEnd - this.seam)
    let guard = 0
    while (this.nextStart < ctx.currentTime + LOOKAHEAD && guard++ < 4) {
      this.schedulePass(this.nextStart)
      this.nextStart += period
    }
  }

  private beginFresh() {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    this.stopVoices()
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(0, now)
    master.gain.linearRampToValueAtTime(1, now + FADE_IN)
    this.nextStart = now + 0.05
    this.pump()
    if (this.pumpTimer === null) this.pumpTimer = window.setInterval(this.pump, 250)
  }

  private stopVoices() {
    for (const v of this.voices) {
      v.src.onended = null
      try {
        v.src.stop()
      } catch {
        /* not started / already stopped */
      }
      try {
        v.src.disconnect()
      } catch {
        /* already disconnected */
      }
      try {
        v.out.disconnect()
      } catch {
        /* already disconnected */
      }
    }
    this.voices.clear()
    this.nextStart = 0
  }

  private clearPump() {
    if (this.pumpTimer !== null) {
      window.clearInterval(this.pumpTimer)
      this.pumpTimer = null
    }
  }

  start() {
    this.running = true
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer)
      this.stopTimer = null
    }
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    void ctx.resume().catch(() => undefined)
    if (this.buffer && this.voices.size > 0) {
      // Switched back on while the fade-out is still running — just fade it back in.
      this.rampMaster(1, FADE_IN)
      if (this.pumpTimer === null) this.pumpTimer = window.setInterval(this.pump, 250)
      this.pump()
      return
    }
    if (this.buffer) {
      this.beginFresh()
      return
    }
    void this.load().then((buf) => {
      if (!buf || !this.running || !this.ctx || this.ctx.state === 'closed') return
      if (this.voices.size === 0) this.beginFresh()
    })
  }

  stop() {
    this.running = false
    this.clearPump()
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer)
      this.stopTimer = null
    }
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    this.rampMaster(0, FADE_OUT)
    this.stopTimer = window.setTimeout(() => {
      this.stopTimer = null
      this.stopVoices()
      if (!this.running && this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => undefined)
    }, (FADE_OUT + 0.2) * 1000)
  }
}

export const music = new MusicEngine()
