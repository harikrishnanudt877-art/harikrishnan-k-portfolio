import { useEffect, useRef, useState } from 'react'
import { sfx } from '../state/audio'
import { useStore } from '../state/store'

const done = new Set<string>()
/** one-time XP for really trying a demo */
const award = (id: string) => {
  if (done.has(id)) return
  done.add(id)
  useStore.getState().addXp(15)
  useStore.getState().showToast('Demo explored · +15 XP', 'info')
}

/* ───────── 1 · Driver drowsiness detection ───────── */
export function DemoDrowsy() {
  const [thr, setThr] = useState(0.2)
  const [auto, setAuto] = useState(true)
  const [hold, setHold] = useState(false)
  const [s, setS] = useState({ ear: 0.32, closed: 0, alert: false, hist: [] as number[] })
  const live = useRef({ thr, auto, hold })
  live.current = { thr, auto, hold }
  useEffect(() => {
    const r = { ear: 0.32, closed: 0, t: 0, hist: [] as number[], alerted: false }
    let raf = 0, last = performance.now(), acc = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const L = live.current
      r.t += dt
      let want = 0.32
      if (L.hold) want = 0.07
      else if (L.auto) { const c = r.t % 8; if ((c > 2.6 && c < 2.78) || (c > 5 && c < 7.3)) want = 0.07 } // a blink, then a micro-sleep
      r.ear += (want - r.ear) * Math.min(1, dt * 14)
      if (r.ear < L.thr) r.closed += dt; else r.closed = 0
      const alert = r.closed > 1.2
      if (alert && !r.alerted) { sfx.bad(); award('drowsy') }
      r.alerted = alert
      acc += dt
      if (acc > 0.04) { acc = 0; r.hist.push(r.ear); if (r.hist.length > 90) r.hist.shift(); setS({ ear: r.ear, closed: r.closed, alert, hist: [...r.hist] }) }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  const ry = Math.max(4, s.ear * 110)
  const col = s.alert ? '#ff4d6d' : '#4ade80'
  const pts = (cx: number) => [0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2; return [cx + Math.cos(a) * 34, 78 + Math.sin(a) * ry] })
  const line = s.hist.map((v, i) => `${(i / 89) * 320},${60 - Math.min(1, v / 0.4) * 56}`).join(' ')
  const ty = 60 - Math.min(1, thr / 0.4) * 56
  return (
    <div className="demo">
      <p className="demo-note">Python + OpenCV + facial landmarks. The Eye Aspect Ratio (EAR) drops when the eyes close; if it stays under the threshold for about 1.2 s, an alert fires.</p>
      <svg viewBox="0 0 320 170" className="demo-svg" role="img" aria-label="Face with eye landmarks">
        <ellipse cx="160" cy="95" rx="92" ry="78" fill="#0b1830" stroke="#1e3a5f" />
        {[110, 210].map((cx) => (
          <g key={cx}>
            <rect x={cx - 42} y={78 - ry - 8} width="84" height={ry * 2 + 16} rx="6" fill="none" stroke={col} strokeWidth="1.6" strokeDasharray="5 3" />
            <ellipse cx={cx} cy="78" rx="34" ry={ry} fill="#e8f1ff" />
            {ry > 12 && <circle cx={cx} cy="78" r={Math.min(12, ry * 0.6)} fill="#0f2a4a" />}
            {pts(cx).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#22d3ee" />)}
          </g>
        ))}
        <path d="M130 140 Q160 154 190 140" stroke="#1e3a5f" strokeWidth="3" fill="none" />
        <text x="12" y="20" fill={col} fontSize="13" fontFamily="monospace">EAR {s.ear.toFixed(2)}</text>
        {s.alert && <text x="160" y="28" textAnchor="middle" fill="#ff4d6d" fontSize="15" fontWeight="700" fontFamily="monospace">⚠ DROWSINESS ALERT</text>}
      </svg>
      <svg viewBox="0 0 320 62" className="demo-svg demo-graph" aria-hidden="true">
        <line x1="0" x2="320" y1={ty} y2={ty} stroke="#ff4d6d" strokeDasharray="4 4" />
        <polyline points={line} fill="none" stroke="#22d3ee" strokeWidth="2" />
      </svg>
      <div className="demo-row">
        <button className="btn" onPointerDown={() => setHold(true)} onPointerUp={() => setHold(false)} onPointerLeave={() => setHold(false)} onPointerCancel={() => setHold(false)}>Hold to close eyes</button>
        <label className="demo-check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto demo (blink + micro-sleep)</label>
      </div>
      <label className="demo-slide">EAR threshold: {thr.toFixed(2)}<input type="range" min="0.1" max="0.3" step="0.01" value={thr} onChange={(e) => setThr(+e.target.value)} /></label>
    </div>
  )
}

/* ───────── 2 · Campus resource reservation ───────── */
const RES = ['Seminar Hall', 'Computer Lab', 'Projector', 'Auditorium']
const SLOTS = ['9–10', '10–11', '11–12', '2–3', '3–4']
type Cell = 'free' | 'booked' | 'pending' | 'mine'
export function DemoCampus() {
  const [grid, setGrid] = useState<Cell[][]>(() => RES.map((_, r) => SLOTS.map((_, c) => (((r * 3 + c * 5) % 7 === 0 || (r + c) % 4 === 1) ? 'booked' : 'free'))))
  const [admin, setAdmin] = useState(false)
  const [msg, setMsg] = useState('Faculty: pick a free slot to request it. Admin: approve pending requests.')
  const click = (r: number, c: number) => {
    const cell = grid[r][c]
    const set = (v: Cell) => setGrid((g) => g.map((row, i) => row.map((x, j) => (i === r && j === c ? v : x))))
    if (cell === 'booked') { sfx.bad(); setMsg(`Conflict: ${RES[r]} is already booked ${SLOTS[c]}. Choose another slot.`) }
    else if (cell === 'free') {
      if (admin) { setMsg('Switch to Faculty to request a slot.'); return }
      sfx.click(); set('pending'); setMsg(`Request sent: ${RES[r]}, ${SLOTS[c]}. Waiting for admin approval…`)
    } else if (cell === 'pending') {
      if (admin) { sfx.good(); set('mine'); setMsg(`Approved ✓ ${RES[r]}, ${SLOTS[c]} is confirmed.`); award('campus') } else setMsg('Still pending: an admin must approve it.')
    } else { sfx.click(); set('free'); setMsg('Reservation cancelled.') }
  }
  return (
    <div className="demo">
      <p className="demo-note">MERN-stack faculty resource reservation: conflict detection plus an approval workflow.</p>
      <div className="demo-row">
        <button className={`chip ${!admin ? 'chip-on' : ''}`} onClick={() => setAdmin(false)}>Faculty view</button>
        <button className={`chip ${admin ? 'chip-on' : ''}`} onClick={() => setAdmin(true)}>Admin view</button>
      </div>
      <div className="demo-table" role="grid">
        <span />
        {SLOTS.map((s) => <b key={s}>{s}</b>)}
        {RES.map((name, r) => (
          <div key={name} className="demo-trow">
            <b>{name}</b>
            {SLOTS.map((s, c) => <button key={s} className={`demo-cell ${grid[r][c]}`} onClick={() => click(r, c)} aria-label={`${name} ${s} ${grid[r][c]}`}>{grid[r][c] === 'booked' ? 'Booked' : grid[r][c] === 'pending' ? 'Pending' : grid[r][c] === 'mine' ? 'Confirmed' : 'Free'}</button>)}
          </div>
        ))}
      </div>
      <p className="demo-msg" aria-live="polite">{msg}</p>
    </div>
  )
}

/* ───────── 3 · eSIM activation (in development) ───────── */
const STEPS = ['Scan the QR code', 'Verify identity', 'Download the eSIM profile', 'Activate the network']
export function DemoEsim() {
  const [step, setStep] = useState(-1)
  const [pct, setPct] = useState(0)
  useEffect(() => {
    if (step < 0 || step > 3) return
    setPct(0)
    let p = 0
    const id = window.setInterval(() => {
      p += 7
      setPct(Math.min(100, p))
      if (p >= 100) { window.clearInterval(id); window.setTimeout(() => { sfx.click(); setStep((n) => n + 1) }, 250) }
    }, 90)
    return () => window.clearInterval(id)
  }, [step])
  useEffect(() => { if (step === 4) { sfx.win(); award('esim') } }, [step])
  return (
    <div className="demo">
      <p className="demo-note">eSIM provisioning flow <b>(in development)</b>: activate a mobile plan without a physical SIM.</p>
      <div className="demo-qr" aria-hidden="true">
        {Array.from({ length: 49 }, (_, i) => <i key={i} className={((i * 7 + (i >> 2)) % 3) ? 'on' : ''} />)}
        {step === 0 && <span className="scan" />}
      </div>
      <ol className="demo-steps">
        {STEPS.map((t, i) => (
          <li key={t} className={step > i ? 'ok' : step === i ? 'run' : ''}>
            <span>{step > i ? '✓' : i + 1}</span>{t}
            {step === i && <i className="bar"><u style={{ width: `${pct}%` }} /></i>}
          </li>
        ))}
      </ol>
      {step === 4 ? <p className="demo-msg">Connected ✓ <span className="bars"><i /><i /><i /><i /></span> eSIM active</p> : null}
      <button className="btn" onClick={() => { sfx.click(); setStep(0) }} disabled={step >= 0 && step < 4}>{step === 4 ? 'Run again' : step < 0 ? 'Start demo' : 'Running…'}</button>
    </div>
  )
}

/* ───────── 4 · Community hydroponics monitor ───────── */
const fit = (v: number, lo: number, hi: number, soft: number) => (v >= lo && v <= hi ? 1 : Math.max(0, 1 - (v < lo ? lo - v : v - hi) / soft))
export function DemoHydro() {
  const [ph, setPh] = useState(6.0)
  const [temp, setTemp] = useState(24)
  const [light, setLight] = useState(14)
  const health = Math.round(fit(ph, 5.5, 6.5, 2) * fit(temp, 18, 26, 10) * fit(light, 12, 16, 8) * 100)
  const pump = ph < 5.5 || ph > 6.5
  useEffect(() => { if (health >= 95) award('hydro') }, [health])
  const stem = 24 + health * 0.9
  const leaves = Math.max(1, Math.round(health / 17))
  const tips: string[] = []
  if (pump) tips.push(ph < 5.5 ? 'pH too low: pump is dosing pH-up.' : 'pH too high: pump is dosing pH-down.')
  if (temp < 18 || temp > 26) tips.push(temp < 18 ? 'Water is cold: enable the heater.' : 'Water is warm: increase aeration.')
  if (light < 12 || light > 16) tips.push(light < 12 ? 'Not enough light hours.' : 'Too many light hours.')
  return (
    <div className="demo">
      <p className="demo-note">Community hydroponics: live sensor readings, automatic dosing and plant health. Move the sliders to change conditions.</p>
      <div className="demo-hydro">
        <svg viewBox="0 0 160 170" className="demo-svg" role="img" aria-label="Plant health">
          <rect x="30" y="120" width="100" height="40" rx="8" fill="#0b2a44" stroke="#1e5a8a" />
          <rect x="32" y="132" width="96" height="26" rx="6" fill="#1a7fc0" opacity="0.65"><animate attributeName="opacity" values="0.55;0.75;0.55" dur="2.4s" repeatCount="indefinite" /></rect>
          <rect x="78" y={120 - stem} width="4" height={stem} fill="#3b8f3b" rx="2" />
          {Array.from({ length: leaves }, (_, i) => (
            <ellipse key={i} cx={80 + (i % 2 ? 14 : -14)} cy={120 - 14 - i * (stem / (leaves + 1))} rx="13" ry="6" fill={health > 50 ? '#4ade80' : health > 25 ? '#a3a33a' : '#8a6a2a'} transform={`rotate(${i % 2 ? -22 : 22} ${80 + (i % 2 ? 14 : -14)} ${120 - 14 - i * (stem / (leaves + 1))})`} />
          ))}
          {pump && <circle cx="140" cy="135" r="6" fill="#fbbf24"><animate attributeName="r" values="4;8;4" dur="0.8s" repeatCount="indefinite" /></circle>}
        </svg>
        <div className="demo-sens">
          <p>Plant health <b className={health > 70 ? 'g' : health > 35 ? 'y' : 'r'}>{health}%</b></p>
          <label>pH {ph.toFixed(1)}<input type="range" min="4" max="9" step="0.1" value={ph} onChange={(e) => setPh(+e.target.value)} /></label>
          <label>Water temp {temp}°C<input type="range" min="10" max="40" step="1" value={temp} onChange={(e) => setTemp(+e.target.value)} /></label>
          <label>Light {light} h/day<input type="range" min="0" max="24" step="1" value={light} onChange={(e) => setLight(+e.target.value)} /></label>
        </div>
      </div>
      <p className="demo-msg" aria-live="polite">{tips.length ? tips.join(' ') : 'All sensors in the ideal range: the plant is thriving.'}</p>
    </div>
  )
}
