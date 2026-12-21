/*
  Real audio analysis for Jarvis's visuals, shared by the sphere and the waveform.
  - Listening: the microphone stream is analysed with the Web Audio API (level + 8 bands).
    It starts only from an explicit click on the microphone button and stops with it.
  - Speaking: browsers do not expose speechSynthesis output to Web Audio, so the visuals
    are driven by the utterance's word-boundary events (real timing, not measured volume).
  Visuals read `audio` every frame; nothing here causes React renders.
*/
export const audio = {
  level: 0,
  bands: new Float32Array(8),
  source: 'none' as 'mic' | 'speech' | 'none',
  /** performance.now() of the last spoken word boundary */
  pulseAt: -1e9,
}

let ctx: AudioContext | null = null
let stream: MediaStream | null = null
let raf = 0

export async function startMic(): Promise<boolean> {
  if (stream) return true
  if (!navigator.mediaDevices?.getUserMedia) return false
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  } catch {
    stream = null
    return false
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  ctx = new AC()
  const src = ctx.createMediaStreamSource(stream)
  const an = ctx.createAnalyser()
  an.fftSize = 1024
  an.smoothingTimeConstant = 0.55
  src.connect(an)
  const time = new Uint8Array(an.fftSize)
  const freq = new Uint8Array(an.frequencyBinCount)
  // log-spaced band edges over ~80 Hz – 8 kHz
  const hz = ctx.sampleRate / an.fftSize
  const edges = Array.from({ length: 9 }, (_, i) => Math.max(1, Math.round((80 * Math.pow(100, i / 8)) / hz)))
  audio.source = 'mic'
  const loop = () => {
    raf = requestAnimationFrame(loop)
    an.getByteTimeDomainData(time)
    let sum = 0
    for (let i = 0; i < time.length; i++) { const v = (time[i] - 128) / 128; sum += v * v }
    const rms = Math.sqrt(sum / time.length)
    audio.level = Math.min(1, Math.max(0, (rms - 0.01) * 5.5))
    an.getByteFrequencyData(freq)
    for (let b = 0; b < 8; b++) {
      let m = 0
      const lo = edges[b], hi = Math.max(edges[b + 1], lo + 1)
      for (let k = lo; k < hi && k < freq.length; k++) m = Math.max(m, freq[k])
      audio.bands[b] = Math.max(0, (m / 255 - 0.25) / 0.75)
    }
  }
  loop()
  return true
}

export function stopMic() {
  cancelAnimationFrame(raf)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  ctx?.close().catch(() => {})
  ctx = null
  audio.level = 0
  audio.bands.fill(0)
  if (audio.source === 'mic') audio.source = 'none'
}

export function speechPulse() {
  audio.pulseAt = performance.now()
  audio.source = 'speech'
}

/** 0..1, decaying after each spoken word boundary */
export function pulseNow(now = performance.now()) {
  return Math.exp(-(now - audio.pulseAt) / 170)
}
