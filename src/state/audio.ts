// Fully procedural WebAudio: reverb, bells, per-zone drones, per-world generative music + ambience beds.
let ctx: AudioContext | null = null
let master: GainNode | null = null
let wet: GainNode | null = null
let amb: { oscs: OscillatorNode[]; gain: GainNode } | null = null
let muted = false
let surface = 0 // 0 metal · 1 grass · 2 glass
try { muted = localStorage.getItem('hk-muted') === '1' } catch { /* ignore */ }
const ROOTS = [55, 49, 58.3, 51.9, 46.2, 62]
const MUL = [1, 1.5, 2.002, 3.01]

function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs)
  const b = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
  }
  return b
}

export function initAudio() {
  if (ctx) { void ctx.resume(); return }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  const c = (ctx = new AC())
  master = c.createGain()
  master.gain.value = muted ? 0 : 0.6
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -16; comp.ratio.value = 4
  master.connect(comp).connect(c.destination)
  const conv = c.createConvolver()
  conv.buffer = impulse(c, 2.2)
  wet = c.createGain()
  wet.gain.value = 0.38
  wet.connect(conv).connect(master)

  const gain = c.createGain()
  gain.gain.value = 0
  gain.gain.linearRampToValueAtTime(0.16, c.currentTime + 3)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 420
  const lfo = c.createOscillator(); const lfoG = c.createGain()
  lfo.frequency.value = 0.07; lfoG.gain.value = 160
  lfo.connect(lfoG).connect(lp.frequency); lfo.start()
  const oscs = MUL.map((m, i) => {
    const o = c.createOscillator()
    o.type = i === 0 ? 'sawtooth' : 'sine'
    o.frequency.value = ROOTS[0] * m
    const g = c.createGain(); g.gain.value = i === 0 ? 0.5 : 0.25
    o.connect(g).connect(lp); o.start()
    return o
  })
  lp.connect(gain).connect(master)
  amb = { oscs, gain }
}

export function setZoneAudio(zone: number) {
  if (!ctx || !amb) return
  const t = ctx.currentTime
  MUL.forEach((m, i) => amb!.oscs[i].frequency.linearRampToValueAtTime(ROOTS[zone] * m, t + 2.5))
}

export const isMuted = () => muted
export function toggleMute(): boolean {
  muted = !muted
  try { localStorage.setItem('hk-muted', muted ? '1' : '0') } catch { /* ignore */ }
  if (master && ctx) master.gain.linearRampToValueAtTime(muted ? 0 : 0.6, ctx.currentTime + 0.1)
  return muted
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number, delay = 0, send = 0) {
  if (!ctx || !master || muted) return
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator(); const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  if (send && wet) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet) }
  o.start(t); o.stop(t + dur + 0.05)
}

/** FM bell with a reverb tail — the "pleasant" voice of the game. */
function bell(freq: number, vol = 0.16, delay = 0, dur = 1.4) {
  if (!ctx || !master || muted) return
  const t = ctx.currentTime + delay
  const car = ctx.createOscillator(); const mod = ctx.createOscillator()
  const mg = ctx.createGain(); const g = ctx.createGain()
  car.frequency.value = freq; mod.frequency.value = freq * 3.5
  mg.gain.setValueAtTime(freq * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.8)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  mod.connect(mg).connect(car.frequency)
  car.connect(g).connect(master)
  if (wet) { const s = ctx.createGain(); s.gain.value = 0.7; g.connect(s).connect(wet) }
  car.start(t); mod.start(t); car.stop(t + dur + 0.1); mod.stop(t + dur + 0.1)
}

let noiseBuf: AudioBuffer | null = null
const nb = () => {
  if (!noiseBuf && ctx) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noiseBuf
}
function noise(dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass', sweepTo?: number, delay = 0) {
  if (!ctx || !master || muted) return
  const s = ctx.createBufferSource(); s.buffer = nb()
  const f = ctx.createBiquadFilter(); f.type = type
  const g = ctx.createGain()
  const t = ctx.currentTime + delay
  f.frequency.setValueAtTime(freq, t)
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(master)
  s.start(t); s.stop(t + dur + 0.05)
}

const PENT = [0, 2, 4, 7, 9]
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)
const pent = (i: number, base = 72) => midi(base + PENT[i % 5] + 12 * Math.floor(i / 5))

export const sfx = {
  step: (run: boolean) => {
    if (surface === 1) noise(0.09, 500, run ? 0.2 : 0.12, 'lowpass')
    else if (surface === 2) { noise(0.05, 3200, 0.06); tone(run ? 520 : 420, 0.06, 'sine', 0.04) }
    else { noise(0.06, run ? 2400 : 1700, run ? 0.2 : 0.13); tone(150, 0.05, 'triangle', 0.05) }
  },
  jump: () => { tone(260, 0.2, 'triangle', 0.13, 640); noise(0.15, 1200, 0.06, 'highpass') },
  land: () => { noise(0.16, 220, 0.38, 'lowpass'); tone(90, 0.14, 'sine', 0.2, 50) },
  pickup: () => { bell(pent(0), 0.16); bell(pent(2), 0.14, 0.07); bell(pent(4), 0.12, 0.14) },
  orb: (n: number) => { bell(pent(n), 0.18); bell(pent(n + 2), 0.14, 0.08); bell(pent(n + 4), 0.12, 0.16); noise(0.5, 6000, 0.05, 'highpass', 9000) },
  secret: () => [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => bell(pent(k, 67), 0.15, i * 0.09, 1.8)),
  unlock: () => { [0, 4, 7, 12].forEach((k) => bell(midi(60 + k), 0.13, 0, 2.2)); tone(55, 1.2, 'sine', 0.2, 110, 0, 0.3) },
  locked: () => { tone(120, 0.14, 'square', 0.08); tone(90, 0.2, 'square', 0.08, undefined, 0.12) },
  hover: () => tone(1500, 0.03, 'sine', 0.03),
  click: () => { tone(700, 0.05, 'square', 0.04); tone(1400, 0.03, 'sine', 0.04) },
  open: () => { tone(420, 0.18, 'sine', 0.1, 760, 0, 0.3); noise(0.2, 1500, 0.04, 'bandpass', 4000) },
  close: () => tone(520, 0.14, 'sine', 0.08, 300),
  warp: () => { tone(90, 1.2, 'sawtooth', 0.12, 900, 0, 0.2); noise(1.0, 600, 0.16, 'bandpass', 5000) },
  gun: () => { tone(900 + Math.random() * 300, 0.06, 'square', 0.04, 260) },
  missile: () => { noise(0.5, 1800, 0.12, 'bandpass', 500); tone(300, 0.3, 'sawtooth', 0.06, 120) },
  boom: () => { noise(0.7, 700, 0.2, 'lowpass', 120); tone(110, 0.5, 'sine', 0.18, 40) },
  hit: () => { noise(0.25, 900, 0.18, 'bandpass', 200); tone(90, 0.25, 'square', 0.1, 60) },
  dash: () => { noise(0.28, 2400, 0.12, 'bandpass', 500); tone(520, 0.14, 'sawtooth', 0.05, 180) },
  doubleJump: () => { tone(520, 0.14, 'triangle', 0.1, 980) },
  pad: () => { tone(180, 0.38, 'sine', 0.15, 760); tone(900, 0.25, 'triangle', 0.07, 1500, 0.08); noise(0.4, 1500, 0.06, 'bandpass', 4000) },
  /** blaster launch: charge whine, zap, rushing air */
  shoot: () => { tone(200, 0.25, 'sawtooth', 0.08, 1500, 0, 0.1); tone(1800, 0.2, 'square', 0.09, 140, 0.25); noise(0.5, 4000, 0.1, 'highpass', 9000, 0.25); noise(1.4, 500, 0.1, 'bandpass', 4000, 0.3) },
  /** grapple swing: hook thunk, rope twang, whoosh */
  rope: () => { tone(320, 0.12, 'triangle', 0.14, 120); tone(220, 0.6, 'triangle', 0.08, 900, 0.12); noise(1.1, 1800, 0.1, 'bandpass', 6000, 0.1) },
  /** rope climb: rhythmic hand-over-hand clinks */
  climb: () => { for (let i = 0; i < 6; i++) tone(520 + (i % 2) * 90, 0.05, 'square', 0.05, undefined, i * 0.14); noise(0.9, 1200, 0.07, 'bandpass', 3000) },
  /** world-to-world jump: sub boom, rising shimmer, rushing air, arrival chime */
  travel: () => {
    tone(45, 1.4, 'sine', 0.35, 30)
    tone(110, 1.5, 'sawtooth', 0.09, 1400, 0, 0.35)
    noise(1.6, 300, 0.22, 'bandpass', 7000)
    ;[0, 4, 7, 11, 14].forEach((k, i) => bell(midi(72 + k), 0.1, 1.3 + i * 0.07, 2.4))
  },
  good: () => { tone(660, 0.12, 'triangle', 0.14, undefined, 0, 0.3); tone(990, 0.2, 'triangle', 0.14, undefined, 0.09, 0.3) },
  bad: () => tone(160, 0.25, 'sawtooth', 0.12, 90),
  win: () => [523, 659, 784, 1046].forEach((f, i) => bell(f, 0.16, i * 0.11, 1.6)),
}

// ---------- per-world generative music + ambience bed ----------
interface Mus { scale: number[]; root: number; ms: number; wave: OscillatorType; bell: boolean; bed: BiquadFilterType; bedF: number; bedV: number; surf: number; bass: number }
const MUS: Mus[] = [
  { scale: [0, 3, 5, 7, 10], root: 110, ms: 190, wave: 'sawtooth', bell: false, bed: 'lowpass', bedF: 220, bedV: 0.05, surf: 0, bass: 55 },
  { scale: [0, 2, 4, 7, 9], root: 196, ms: 720, wave: 'sine', bell: true, bed: 'bandpass', bedF: 700, bedV: 0.07, surf: 1, bass: 49 },
  { scale: [0, 2, 4, 6, 8, 10], root: 165, ms: 280, wave: 'triangle', bell: false, bed: 'highpass', bedF: 5000, bedV: 0.018, surf: 2, bass: 41 },
  { scale: [0, 2, 4, 6, 7, 9, 11], root: 147, ms: 460, wave: 'sine', bell: true, bed: 'bandpass', bedF: 1800, bedV: 0.03, surf: 2, bass: 73 },
  { scale: [0, 7, 12, 14, 19], root: 82, ms: 1150, wave: 'sine', bell: false, bed: 'lowpass', bedF: 90, bedV: 0.09, surf: 0, bass: 36 },
]
let musTimer = 0
let bedNode: { src: AudioBufferSourceNode; g: GainNode } | null = null
let tick = 0
function stopBed() {
  if (bedNode && ctx) { const b = bedNode; b.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); setTimeout(() => { try { b.src.stop() } catch { /* ignore */ } }, 1200) }
  bedNode = null
}
export function setWorldAudio(w: number | null) {
  window.clearInterval(musTimer); musTimer = 0
  stopBed()
  surface = 0
  if (amb && ctx) amb.gain.gain.linearRampToValueAtTime(w === null ? 0.16 : 0.05, ctx.currentTime + 1.5)
  if (w === null || !ctx || !master) return
  const m = MUS[w]
  surface = m.surf
  const src = ctx.createBufferSource(); src.buffer = nb(); src.loop = true
  const f = ctx.createBiquadFilter(); f.type = m.bed; f.frequency.value = m.bedF
  const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(m.bedV, ctx.currentTime + 2)
  src.connect(f).connect(g).connect(master); src.start()
  bedNode = { src, g }
  tick = 0
  musTimer = window.setInterval(() => {
    tick++
    const deg = m.scale[Math.floor(Math.random() * m.scale.length)]
    const oct = Math.random() < 0.3 ? 2 : 1
    const fq = m.root * Math.pow(2, deg / 12) * oct
    if (tick % 4 === 1) tone(m.bass, (m.ms / 1000) * 3.5, 'sine', 0.12, undefined, 0, 0.2)
    if (Math.random() < (m.bell ? 0.7 : 0.55)) { if (m.bell) bell(fq * 2, 0.07, 0, 2.2); else tone(fq * 2, 0.16, m.wave, 0.035, undefined, 0, 0.5) }
  }, m.ms)
}
