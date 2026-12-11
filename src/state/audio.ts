// Fully procedural WebAudio sound engine: stereo reverb + ping-pong echo, layered synth voices, a step-sequenced
// generative score (per zone / world / flight / finale), cinematic SFX, and an analyser for the music-wave visuals.
let ctx: AudioContext | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null
let musBus: GainNode | null = null
let wet: GainNode | null = null // reverb send
let dly: GainNode | null = null // echo send
let analyser: AnalyserNode | null = null
let muted = false
let surface = 0 // 0 metal · 1 grass · 2 glass
try { muted = localStorage.getItem('hk-muted') === '1' } catch { /* ignore */ }

export const getAnalyser = () => analyser

function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs)
  const b = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const k = i / len
      lp += ((Math.random() * 2 - 1) - lp) * (0.9 - 0.8 * k) // darker as the tail decays
      d[i] = lp * Math.pow(1 - k, 2.4) * (i < 600 ? i / 600 : 1)
    }
  }
  return b
}

export function initAudio() {
  if (ctx) { void ctx.resume(); return }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  const c = (ctx = new AC())
  master = c.createGain()
  master.gain.value = muted ? 0 : 0.8
  const sat = c.createWaveShaper() // gentle tape-style saturation
  const curve = new Float32Array(1024)
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 1.6) }
  sat.curve = curve
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2
  master.connect(sat).connect(comp).connect(c.destination)
  analyser = c.createAnalyser()
  analyser.fftSize = 256
  analyser.smoothingTimeConstant = 0.82
  master.connect(analyser)

  sfxBus = c.createGain(); sfxBus.gain.value = 0.95; sfxBus.connect(master)
  musBus = c.createGain(); musBus.gain.value = 0.62; musBus.connect(master)

  const conv = c.createConvolver()
  conv.buffer = impulse(c, 3)
  wet = c.createGain(); wet.gain.value = 0.55
  const rev = c.createGain(); rev.gain.value = 0.7
  wet.connect(conv).connect(rev).connect(master)

  const d1 = c.createDelay(1); d1.delayTime.value = 0.27
  const d2 = c.createDelay(1); d2.delayTime.value = 0.41
  const fb = c.createGain(); fb.gain.value = 0.32
  const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600
  dly = c.createGain(); dly.gain.value = 0.4
  dly.connect(d1); d1.connect(dlp); dlp.connect(d2); d2.connect(fb); fb.connect(d1)
  const dOut = c.createGain(); dOut.gain.value = 0.45
  dlp.connect(dOut); d2.connect(dOut); dOut.connect(master)

  refresh()
}

export const audioActive = () => ctx?.state === 'running' && !muted
export const isMuted = () => muted
export function toggleMute(): boolean {
  muted = !muted
  try { localStorage.setItem('hk-muted', muted ? '1' : '0') } catch { /* ignore */ }
  if (master && ctx) master.gain.linearRampToValueAtTime(muted ? 0 : 0.8, ctx.currentTime + 0.1)
  return muted
}

/* ───────── voices ───────── */
interface V { type?: OscillatorType; vol?: number; a?: number; slide?: number; delay?: number; at?: number; pan?: number; rev?: number; echo?: number; lp?: number; lpTo?: number; det?: number; bus?: GainNode | null }
function osc(freq: number, dur: number, o: V = {}) {
  if (!ctx || muted) return
  const bus = o.bus ?? sfxBus
  if (!bus) return
  const t = o.at ?? ctx.currentTime + (o.delay ?? 0)
  const s = ctx.createOscillator()
  s.type = o.type ?? 'sine'
  s.frequency.setValueAtTime(freq, t)
  if (o.slide) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur)
  if (o.det) s.detune.value = o.det
  const g = ctx.createGain()
  const a = o.a ?? 0.006
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.15, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let n: AudioNode = s
  if (o.lp) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'
    f.frequency.setValueAtTime(o.lp, t)
    if (o.lpTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.lpTo), t + dur)
    n.connect(f); n = f
  }
  n.connect(g)
  let tail: AudioNode = g
  if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p }
  tail.connect(bus)
  if (o.rev && wet) { const r = ctx.createGain(); r.gain.value = o.rev; tail.connect(r).connect(wet) }
  if (o.echo && dly) { const r = ctx.createGain(); r.gain.value = o.echo; tail.connect(r).connect(dly) }
  s.start(t); s.stop(t + dur + 0.05)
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
interface N { type?: BiquadFilterType; sweep?: number; delay?: number; at?: number; pan?: number; rev?: number; q?: number; a?: number; bus?: GainNode | null }
function noise(dur: number, freq: number, vol: number, o: N = {}) {
  if (!ctx || muted) return
  const bus = o.bus ?? sfxBus
  if (!bus) return
  const s = ctx.createBufferSource(); s.buffer = nb()
  const f = ctx.createBiquadFilter(); f.type = o.type ?? 'bandpass'
  if (o.q) f.Q.value = o.q
  const g = ctx.createGain()
  const t = o.at ?? ctx.currentTime + (o.delay ?? 0)
  f.frequency.setValueAtTime(freq, t)
  if (o.sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.sweep), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(o.a ?? 0.05, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let tail: AudioNode = g
  s.connect(f).connect(g)
  if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p }
  tail.connect(bus)
  if (o.rev && wet) { const r = ctx.createGain(); r.gain.value = o.rev; tail.connect(r).connect(wet) }
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05)
}

/** Two-operator FM bell with a shimmering partial and a reverb tail. */
function bell(freq: number, vol = 0.14, delay = 0, dur = 1.6, o: { rev?: number; echo?: number; bus?: GainNode | null; at?: number; pan?: number } = {}) {
  if (!ctx || muted) return
  const bus = o.bus ?? sfxBus
  if (!bus) return
  const t = o.at ?? ctx.currentTime + delay
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), sh = ctx.createOscillator()
  const mg = ctx.createGain(), g = ctx.createGain(), sg = ctx.createGain()
  car.frequency.value = freq; mod.frequency.value = freq * 3.51; sh.frequency.value = freq * 2.01
  mg.gain.setValueAtTime(freq * 1.8, t); mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.7)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  sg.gain.value = 0.35
  mod.connect(mg).connect(car.frequency)
  car.connect(g); sh.connect(sg).connect(g)
  let tail: AudioNode = g
  if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p }
  tail.connect(bus)
  if (wet) { const r = ctx.createGain(); r.gain.value = o.rev ?? 0.8; tail.connect(r).connect(wet) }
  if (o.echo && dly) { const r = ctx.createGain(); r.gain.value = o.echo; tail.connect(r).connect(dly) }
  car.start(t); mod.start(t); sh.start(t)
  const end = t + dur + 0.1
  car.stop(end); mod.stop(end); sh.stop(end)
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)
const PENT = [0, 2, 4, 7, 9]
const pent = (i: number, base = 72) => midi(base + PENT[i % 5] + 12 * Math.floor(i / 5))
const pan = () => (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.4)

/** Deep impact: sub drop + body thump + debris crackle. */
function impact(size = 1, at?: number) {
  osc(95 * size, 1.1, { vol: 0.5, slide: 28, a: 0.003, at })
  osc(190, 0.35, { vol: 0.16, slide: 50, type: 'triangle', at })
  noise(0.9, 2400, 0.3 * size, { type: 'lowpass', sweep: 90, rev: 0.5, at })
  noise(0.5, 6500, 0.09, { type: 'highpass', sweep: 3000, at })
}

export const sfx = {
  motor: (type: string, throttle: number) => {
    if (!audioActive()) return
    const base = type === 'ocean' ? 48 : type === 'land' ? 63 : type === 'sky' ? 107 : 84
    const rpm = base*(1+Math.min(1.7,throttle)*.9)
    osc(rpm,.34,{ type:'triangle',vol:.042,a:.07,slide:rpm*1.035 })
    noise(.33, type==='ocean'?420:1150,.033+throttle*.018,{type:'lowpass',sweep:850+throttle*370})
  },
  flyby: () => {
    if (!audioActive()) return
    noise(1.25, 460, .19, { sweep: 2800, pan: -.72, a: .31, rev: .35 })
    noise(1.15, 2200, .16, { sweep: 220, pan: .7, delay: .35, rev: .45 })
    osc(108, 1.25, { type: 'triangle', slide: 43, vol: .16, a: .18 })
  },
  chapter: (n: number) => {
    bell(pent(n, 57), .08, 0, 1.1, { pan: -.25 })
    bell(pent(n+2, 57), .065, .12, 1.4, { pan: .3 })
  },
  step: (run: boolean) => {
    const j = 0.9 + Math.random() * 0.2
    if (surface === 1) { noise(0.09, 520 * j, run ? 0.16 : 0.1, { type: 'lowpass' }); noise(0.05, 4200, 0.02, { type: 'highpass' }) }
    else if (surface === 2) { noise(0.05, 3400, 0.05); osc((run ? 560 : 440) * j, 0.07, { vol: 0.035, rev: 0.4 }) }
    else { noise(0.06, (run ? 2300 : 1600) * j, run ? 0.15 : 0.1); osc(140 * j, 0.06, { type: 'triangle', vol: 0.05 }) }
  },
  jump: () => { osc(280, 0.22, { type: 'triangle', vol: 0.12, slide: 720 }); noise(0.18, 1400, 0.05, { type: 'highpass', sweep: 4000 }) },
  doubleJump: () => { osc(420, 0.16, { type: 'triangle', vol: 0.11, slide: 1100, rev: 0.4 }); bell(midi(88), 0.07, 0.05, 0.9); noise(0.22, 3000, 0.05, { type: 'highpass', sweep: 7000 }) },
  land: () => { osc(110, 0.2, { vol: 0.28, slide: 45 }); noise(0.16, 260, 0.32, { type: 'lowpass' }) },
  pickup: () => {
    ;[0, 2, 4, 7].forEach((k, i) => bell(pent(k, 74), 0.12, i * 0.055, 1.3, { echo: 0.25, pan: (i % 2 ? 0.3 : -0.3) }))
    noise(0.7, 7000, 0.05, { type: 'highpass', sweep: 11000, rev: 0.5 })
    osc(70, 0.2, { vol: 0.12, slide: 45 })
  },
  orb: (n: number) => {
    ;[0, 2, 4, 5, 7].forEach((k, i) => bell(pent(n + k), 0.13, i * 0.06, 1.8, { echo: 0.3, pan: i % 2 ? 0.35 : -0.35 }))
    noise(0.8, 5500, 0.05, { type: 'highpass', sweep: 10000, rev: 0.6 })
    osc(55, 0.5, { vol: 0.16, slide: 40 })
  },
  secret: () => {
    ;[0, 2, 4, 5, 7, 9, 10, 12].forEach((k, i) => bell(pent(k, 67), 0.13, i * 0.085, 2.4, { echo: 0.4, pan: Math.sin(i) * 0.5 }))
    ;[0, 7, 12].forEach((k) => osc(midi(48 + k), 2.2, { type: 'sawtooth', vol: 0.04, a: 0.9, lp: 700, rev: 0.8, delay: 0.3 }))
  },
  unlock: () => {
    ;[0, 4, 7, 12, 16].forEach((k, i) => bell(midi(60 + k), 0.11, i * 0.05, 2.6, { echo: 0.35 }))
    osc(55, 1.4, { vol: 0.2, slide: 110, rev: 0.4 })
    noise(1.2, 400, 0.1, { sweep: 7000, rev: 0.5 })
  },
  locked: () => { osc(130, 0.14, { type: 'square', vol: 0.07, lp: 700 }); osc(98, 0.22, { type: 'square', vol: 0.07, lp: 600, delay: 0.12 }) },
  hover: () => osc(1800, 0.03, { vol: 0.02 }),
  click: () => { osc(900, 0.05, { type: 'triangle', vol: 0.05 }); osc(1800, 0.03, { vol: 0.03 }) },
  open: () => { osc(380, 0.22, { vol: 0.09, slide: 820, rev: 0.4 }); noise(0.24, 1400, 0.05, { sweep: 5000 }) },
  close: () => { osc(560, 0.16, { vol: 0.07, slide: 280 }); noise(0.14, 3000, 0.03, { type: 'highpass', sweep: 800 }) },
  warp: () => { osc(80, 1.2, { type: 'sawtooth', vol: 0.1, slide: 900, lp: 400, lpTo: 5000, rev: 0.3 }); noise(1.1, 500, 0.16, { sweep: 6000, rev: 0.4 }) },
  gun: () => { const p = pan() * 0.8; osc(1900 + Math.random() * 400, 0.09, { type: 'sawtooth', vol: 0.035, slide: 260, pan: p }); noise(0.03, 6000, 0.04, { type: 'highpass', pan: p }) },
  missile: () => { noise(0.18, 300, 0.2, { type: 'lowpass', sweep: 900 }); noise(0.8, 500, 0.13, { sweep: 4200, rev: 0.3, delay: 0.05 }); osc(180, 0.5, { type: 'sawtooth', vol: 0.06, slide: 700, lp: 900, delay: 0.05 }) },
  boom: () => { impact(1) ; noise(0.45, 5000, 0.07, { type: 'highpass', sweep: 1500, delay: 0.05, rev: 0.4 }) },
  hit: () => { bell(midi(54), 0.13, 0, 0.5, { rev: 0.3 }); noise(0.18, 1200, 0.16, { sweep: 300 }); osc(85, 0.2, { type: 'square', vol: 0.08, slide: 50, lp: 400 }) },
  dash: () => { noise(0.3, 2600, 0.13, { sweep: 500, pan: pan() }); osc(600, 0.16, { type: 'sawtooth', vol: 0.04, slide: 160, lp: 1800 }) },
  pad: () => {
    osc(160, 0.4, { vol: 0.14, slide: 820, a: 0.01, rev: 0.3 })
    osc(900, 0.3, { type: 'triangle', vol: 0.06, slide: 1700, delay: 0.1, echo: 0.2 })
    noise(0.45, 1600, 0.05, { sweep: 5000 })
  },
  shoot: () => { osc(200, 0.3, { type: 'sawtooth', vol: 0.08, slide: 1500, rev: 0.3 }); osc(1800, 0.22, { type: 'square', vol: 0.07, slide: 140, delay: 0.25 }); noise(1.4, 500, 0.1, { sweep: 4000, delay: 0.3 }) },
  rope: () => { osc(320, 0.12, { type: 'triangle', vol: 0.12, slide: 120 }); osc(220, 0.6, { type: 'triangle', vol: 0.08, slide: 900, delay: 0.12, echo: 0.2 }); noise(1.1, 1800, 0.1, { sweep: 6000, delay: 0.1 }) },
  climb: () => { for (let i = 0; i < 6; i++) osc(520 + (i % 2) * 90, 0.06, { type: 'square', vol: 0.04, lp: 2400, delay: i * 0.14 }); noise(0.9, 1200, 0.07, { sweep: 3000 }) },
  /** world-to-world jump: sub boom, rising riser, rushing air, arrival chime */
  travel: () => {
    osc(45, 1.5, { vol: 0.38, slide: 28 })
    osc(90, 2.2, { type: 'sawtooth', vol: 0.07, slide: 1600, lp: 300, lpTo: 6000, rev: 0.4 })
    noise(2, 300, 0.22, { sweep: 8000, rev: 0.4 })
    ;[0, 4, 7, 11, 14].forEach((k, i) => bell(midi(72 + k), 0.1, 1.5 + i * 0.07, 2.8, { echo: 0.4 }))
  },
  good: () => { bell(midi(79), 0.11, 0, 1, { echo: 0.25 }); bell(midi(86), 0.11, 0.09, 1.2, { echo: 0.25 }) },
  bad: () => { osc(170, 0.28, { type: 'sawtooth', vol: 0.09, slide: 80, lp: 700 }); osc(130, 0.3, { type: 'square', vol: 0.05, slide: 70, lp: 500 }) },
  win: () => { ;[0, 4, 7, 12].forEach((k, i) => bell(midi(72 + k), 0.14, i * 0.1, 2, { echo: 0.35 })); osc(65, 1, { vol: 0.14, slide: 130, delay: 0.3 }) },
  /** brass-style fanfare for big moments */
  fanfare: () => {
    ;[[0, 0], [4, 0.12], [7, 0.24], [12, 0.4]].forEach(([k, d]) => {
      ;[-6, 6].forEach((det) => osc(midi(60 + k), 1.4, { type: 'sawtooth', vol: 0.05, a: 0.06, det, lp: 1800, lpTo: 600, delay: d, rev: 0.6 }))
      bell(midi(84 + k), 0.09, d, 2.4, { echo: 0.4 })
    })
    impact(0.8)
  },
  /** firework: whistle up, pop, crackle */
  pop: () => { osc(700, 0.3, { vol: 0.025, slide: 2400, pan: pan() }); noise(0.4, 3800, 0.07, { type: 'highpass', sweep: 1200, rev: 0.5, pan: pan(), delay: 0.28 }); osc(240, 0.22, { vol: 0.05, slide: 80, delay: 0.28 }) },
  impact: (size = 1) => impact(size),
  /** rising cinematic riser */
  riser: (dur = 4) => {
    osc(110, dur, { type: 'sawtooth', vol: 0.09, slide: 1760, lp: 300, lpTo: 7000, a: dur * 0.6, rev: 0.4 })
    noise(dur, 400, 0.18, { sweep: 9000, a: dur * 0.7, rev: 0.3 })
  },
}

/* ───────── generative score ───────── */
interface Song { bpm: number; root: number; prog: [number, 0 | 1][]; arpStep: number; arpProb: number; arpType: OscillatorType; arpBell: boolean; drums: 0 | 1 | 2; bass: boolean; pad: number; vol: number; timp?: boolean; bed?: { f: number; v: number; t: BiquadFilterType } }
const ZONE_SONGS: Song[] = [
  { bpm: 128, root: 45, prog: [[0, 0], [5, 0], [9, 1], [7, 0]], arpStep: 2, arpProb: 0.92, arpType: 'triangle', arpBell: false, drums: 2, bass: true, pad: 2400, vol: 0.9 },
  { bpm: 76, root: 43, prog: [[0, 0], [5, 0], [7, 0], [5, 0]], arpStep: 4, arpProb: 0.6, arpType: 'triangle', arpBell: true, drums: 0, bass: true, pad: 1100, vol: 0.9 },
  { bpm: 84, root: 46, prog: [[0, 1], [5, 0], [8, 0], [7, 0]], arpStep: 2, arpProb: 0.5, arpType: 'sawtooth', arpBell: false, drums: 1, bass: true, pad: 1000, vol: 0.85 },
  { bpm: 62, root: 44, prog: [[0, 1], [3, 0], [8, 0], [10, 0]], arpStep: 4, arpProb: 0.5, arpType: 'sine', arpBell: true, drums: 0, bass: true, pad: 800, vol: 0.9 },
  { bpm: 92, root: 41, prog: [[0, 0], [7, 0], [9, 1], [5, 0]], arpStep: 2, arpProb: 0.6, arpType: 'sawtooth', arpBell: false, drums: 1, bass: true, pad: 1300, vol: 0.85 },
  { bpm: 72, root: 48, prog: [[0, 0], [9, 1], [5, 0], [7, 0]], arpStep: 4, arpProb: 0.6, arpType: 'triangle', arpBell: true, drums: 0, bass: true, pad: 1200, vol: 0.9 },
]
const WORLD_SONGS: Song[] = [
  { bpm: 104, root: 40, prog: [[0, 1], [8, 0], [3, 0], [10, 0]], arpStep: 2, arpProb: 0.85, arpType: 'sawtooth', arpBell: false, drums: 2, bass: true, pad: 900, vol: 0.9, bed: { f: 260, v: 0.05, t: 'lowpass' } },
  { bpm: 68, root: 43, prog: [[0, 0], [7, 0], [9, 1], [5, 0]], arpStep: 4, arpProb: 0.7, arpType: 'sine', arpBell: true, drums: 0, bass: true, pad: 1400, vol: 0.9, bed: { f: 700, v: 0.06, t: 'bandpass' } },
  { bpm: 112, root: 41, prog: [[0, 1], [10, 0], [8, 0], [7, 0]], arpStep: 1, arpProb: 0.7, arpType: 'triangle', arpBell: true, drums: 1, bass: true, pad: 1800, vol: 0.85, bed: { f: 5200, v: 0.015, t: 'highpass' } },
  { bpm: 84, root: 45, prog: [[0, 0], [4, 1], [9, 1], [7, 0]], arpStep: 2, arpProb: 0.75, arpType: 'sine', arpBell: true, drums: 0, bass: true, pad: 1600, vol: 0.9 },
  { bpm: 58, root: 36, prog: [[0, 1], [8, 0], [5, 0], [7, 1]], arpStep: 8, arpProb: 0.55, arpType: 'sine', arpBell: true, drums: 0, bass: true, pad: 700, vol: 1, bed: { f: 90, v: 0.08, t: 'lowpass' } },
]
WORLD_SONGS.push({ bpm:118, root:47, prog:[[0,0],[5,0],[2,1],[7,0]], arpStep:2, arpProb:.86, arpType:'sine', arpBell:true, drums:1,bass:true,pad:1600,vol:.84,bed:{f:620,v:.055,t:'bandpass'} })
const WORLD_SURF = [0, 1, 2, 2, 0]
const FLIGHT_ROOT: Record<string, number> = { tunnel: 38, ocean: 40, land: 43, sky: 45, space: 36 }
const FINALE: Song = { bpm: 72, root: 43, prog: [[0, 0], [7, 0], [9, 1], [5, 0], [0, 0], [7, 0], [5, 0], [7, 0]], arpStep: 2, arpProb: 0.9, arpType: 'triangle', arpBell: true, drums: 0, bass: true, pad: 2200, vol: 1.1, timp: true }

let curZone = 0
let curWorld: number | null = null
let flightSong: Song | null = null
let finale = false
let song: Song | null = null
let songBus: GainNode | null = null
let bedNode: { src: AudioBufferSourceNode; g: GainNode } | null = null
let timer = 0
let step = 0
let nextT = 0

function stopSong() {
  window.clearInterval(timer); timer = 0
  if (ctx && songBus) {
    const b = songBus
    b.gain.cancelScheduledValues(ctx.currentTime)
    b.gain.setValueAtTime(b.gain.value, ctx.currentTime)
    b.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2)
    window.setTimeout(() => { try { b.disconnect() } catch { /* ignore */ } }, 1500)
  }
  songBus = null
  if (bedNode && ctx) { const bd = bedNode; bd.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); window.setTimeout(() => { try { bd.src.stop() } catch { /* ignore */ } }, 1200) }
  bedNode = null
}

function startSong(s: Song) {
  if (!ctx || !musBus) return
  if (song === s && timer) return
  stopSong()
  song = s
  songBus = ctx.createGain()
  songBus.gain.value = 0
  songBus.gain.linearRampToValueAtTime(s.vol, ctx.currentTime + 1.6)
  songBus.connect(musBus)
  if (s.bed) {
    const src = ctx.createBufferSource(); src.buffer = nb(); src.loop = true
    const f = ctx.createBiquadFilter(); f.type = s.bed.t; f.frequency.value = s.bed.f
    const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(s.bed.v, ctx.currentTime + 2)
    src.connect(f).connect(g).connect(musBus); src.start()
    bedNode = { src, g }
  }
  step = 0
  nextT = ctx.currentTime + 0.12
  timer = window.setInterval(() => {
    if (!ctx || !song) return
    const sd = 60 / song.bpm / 4
    while (nextT < ctx.currentTime + 0.25) { scheduleStep(step, nextT, sd); nextT += sd; step++ }
  }, 50)
}

function scheduleStep(i: number, t: number, sd: number) {
  const s = song
  const bus = songBus
  if (!s || !bus) return
  const bar = Math.floor(i / 16)
  const [off, minor] = s.prog[bar % s.prog.length]
  const rootM = s.root + off
  const third = minor ? 3 : 4
  const tri = [0, third, 7, 12, 12 + third, 19]
  const k = i % 16
  if (k === 0) {
    // pad: detuned saw chord, slow attack, filter breathing
    ;[0, third, 7, 12].forEach((iv, n) => {
      ;[-8, 8].forEach((det) => osc(midi(rootM + 12 + iv), sd * 16 * 1.05, { type: 'sawtooth', vol: 0.016, a: sd * 6, det, lp: s.pad, lpTo: s.pad * 0.6, rev: 0.7, bus, at: t, pan: (n - 1.5) * 0.25 }))
    })
    if (s.bass) osc(midi(rootM - 12), sd * 15, { vol: 0.13, a: 0.02, bus, at: t, lp: 400 })
    if (s.timp) { osc(70, 1.4, { vol: 0.36, slide: 40, bus, at: t }); noise(0.5, 400, 0.12, { type: 'lowpass', bus, at: t, rev: 0.6 }) }
  }
  if (s.bass && s.drums >= 1 && (k === 0 || k === 6 || k === 10)) osc(midi(rootM - 12), sd * 3.4, { type: 'sawtooth', vol: 0.07, lp: 500, lpTo: 150, bus, at: t })
  // arpeggio
  if (i % s.arpStep === 0 && Math.random() < s.arpProb) {
    const pat = [0, 2, 1, 3, 2, 4, 3, 5]
    const idx = pat[(i / s.arpStep) % 8 | 0]
    const note = rootM + 12 + tri[idx]
    if (s.arpBell) bell(midi(note + 12), 0.05, 0, 1.8, { at: t, bus, echo: 0.5, rev: 0.8, pan: Math.sin(i) * 0.4 })
    else osc(midi(note + 12), sd * 1.6, { type: s.arpType, vol: 0.035, lp: 3000, lpTo: 900, bus, at: t, echo: 0.35, rev: 0.4, pan: Math.sin(i) * 0.3 })
  }
  // drums
  if (s.drums >= 1) {
    const kick = k === 0 || k === 8 || (s.drums === 2 && (k === 4 || k === 12))
    if (kick) { osc(150, 0.2, { vol: 0.34, slide: 42, a: 0.002, bus, at: t }); noise(0.02, 3000, 0.04, { type: 'highpass', bus, at: t }) }
    if (s.drums === 2 && (k === 4 || k === 12)) noise(0.16, 1900, 0.08, { bus, at: t, rev: 0.3, q: 0.8 })
    if (k % 2 === 1) noise(0.04, 8500, s.drums === 2 ? 0.035 : 0.022, { type: 'highpass', bus, at: t })
  }
}

function refresh() {
  if (!ctx) return
  if (finale) startSong(FINALE)
  else if (flightSong) startSong(flightSong)
  else if (curWorld !== null) startSong(WORLD_SONGS[curWorld] ?? WORLD_SONGS[0])
  else startSong(ZONE_SONGS[curZone] ?? ZONE_SONGS[0])
}

export function setZoneAudio(zone: number) {
  curZone = zone
  if (curWorld === null && !flightSong && !finale) refresh()
}
export function setWorldAudio(w: number | null) {
  curWorld = w
  surface = w === null ? 0 : WORLD_SURF[w] ?? 0
  refresh()
}
/** Driving flight score (pass null to return to the normal music). */
export function setFlightAudio(theme: string | null, level = 0) {
  if (theme === null) { flightSong = null; refresh(); return }
  flightSong = { bpm: 124 + level * 3, root: FLIGHT_ROOT[theme] ?? 40, prog: [[0, 1], [8, 0], [3, 0], [10, 0]], arpStep: 1, arpProb: 0.8, arpType: 'sawtooth', arpBell: false, drums: 2, bass: true, pad: 1200, vol: 0.95 }
  refresh()
}
/** Epic ending score. */
export function setFinaleAudio(on: boolean) {
  finale = on
  refresh()
}
