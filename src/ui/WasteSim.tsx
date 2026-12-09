import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { sfx } from '../state/audio'

/**
 * Smart Waste Sorting — a playable SIMULATION inspired by the project's theme (AI vision).
 * Detections, confidences and the robot are simulated for gameplay; they are not the real system's model or results.
 */
const W = 640
const H = 360
const BELT_Y = 252
const RAIL_Y = 96
const TOTAL = 20
const PASS_SCORE = 80
const SPEED = 92
const GATE: [number, number] = [110, 230]

type Kind = 'plastic' | 'paper' | 'metal' | 'organic' | 'glass'
const KINDS: { k: Kind; label: string; color: string }[] = [
  { k: 'plastic', label: 'Plastic', color: '#38bdf8' },
  { k: 'paper', label: 'Paper', color: '#e2e8f0' },
  { k: 'metal', label: 'Metal', color: '#94a3b8' },
  { k: 'organic', label: 'Organic', color: '#4ade80' },
  { k: 'glass', label: 'Glass', color: '#2dd4bf' },
]
const binX = (k: Kind) => 70 + KINDS.findIndex((q) => q.k === k) * 125

interface Item { id: number; kind: Kind; x: number; y: number; pred?: Kind; conf?: number; state: 'belt' | 'claimed' | 'carried' | 'done' }
interface Fx { x: number; y: number; text: string; color: string; t: number }
type Phase = 'idle' | 'reach' | 'lower' | 'grab' | 'lift' | 'carry' | 'return'

const makeSim = () => ({
  running: false, done: false, t: 0, spawned: 0, nextSpawn: 0.6, nextId: 1,
  items: [] as Item[], fx: [] as Fx[], bins: { plastic: 0, paper: 0, metal: 0, organic: 0, glass: 0 } as Record<Kind, number>,
  score: 0, correct: 0, wrong: 0, missed: 0, auto: 0, manual: 0, processed: 0,
  arm: { x: 320, grip: RAIL_Y, phase: 'idle' as Phase, target: null as Item | null, timer: 0 },
  targetId: null as number | null, th: 0.75,
})

export default function WasteSim() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sim = useRef(makeSim())
  const [hud, setHud] = useState({ score: 0, processed: 0, auto: 0, manual: 0, missed: 0, correct: 0, wrong: 0, running: false, done: false, review: false })
  const [th, setTh] = useState(0.75)
  const markSolved = useStore((s) => s.markSolved)

  const start = useCallback(() => {
    const keep = sim.current.th
    sim.current = makeSim()
    sim.current.th = keep
    sim.current.running = true
    sfx.click()
  }, [])

  const reviewTarget = () => {
    const s = sim.current
    const flagged = s.items.filter((i) => i.state === 'belt' && i.pred && (i.conf as number) < s.th)
    const picked = flagged.find((i) => i.id === s.targetId)
    return picked ?? flagged.sort((a, b) => b.x - a.x)[0]
  }

  const classify = useCallback((kind: Kind) => {
    const s = sim.current
    if (!s.running) return
    const it = reviewTarget()
    if (!it) return
    it.state = 'done'
    s.processed++
    s.manual++
    s.bins[kind]++
    if (kind === it.kind) { s.score += 10; s.correct++; s.fx.push({ x: it.x, y: it.y - 40, text: '+10', color: '#34d399', t: 0 }); sfx.good() }
    else { s.score -= 5; s.wrong++; s.fx.push({ x: it.x, y: it.y - 40, text: '−5 wrong bin', color: '#f87171', t: 0 }); sfx.bad() }
    s.targetId = null
  }, [])

  useEffect(() => { sim.current.th = th }, [th])

  // keyboard: 1-5 classify, Space start
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/^Digit[1-5]$/.test(e.code)) { classify(KINDS[Number(e.code.slice(5)) - 1].k); e.stopPropagation() }
      else if (e.code === 'Space' && !sim.current.running && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); start() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [classify, start])

  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let raf = 0
    let last = performance.now()
    let hudT = 0

    const resolveAuto = (it: Item) => {
      const s = sim.current
      it.state = 'done'
      s.processed++
      s.auto++
      s.bins[it.pred as Kind]++
      if (it.pred === it.kind) { s.score += 10; s.correct++; s.fx.push({ x: binX(it.pred as Kind), y: 70, text: '+10', color: '#34d399', t: 0 }); sfx.good() }
      else { s.score -= 5; s.wrong++; s.fx.push({ x: binX(it.pred as Kind), y: 70, text: '−5 contaminated', color: '#f87171', t: 0 }); sfx.bad() }
    }

    const update = (dt: number) => {
      const s = sim.current
      if (!s.running) return
      s.t += dt
      if (s.spawned < TOTAL && s.t >= s.nextSpawn) {
        s.items.push({ id: s.nextId++, kind: KINDS[Math.floor(Math.random() * 5)].k, x: -24, y: BELT_Y - 22, state: 'belt' })
        s.spawned++
        s.nextSpawn = s.t + 1.2 + Math.random() * 0.55
      }
      for (const it of s.items) {
        if (it.state === 'belt' || it.state === 'claimed') it.x += SPEED * dt
        if (!it.pred && it.x >= GATE[0]) {
          // simulated vision: confidence is noisy; accuracy rises with confidence
          const conf = 0.48 + Math.pow(Math.random(), 0.7) * 0.51
          const ok = Math.random() < 0.35 + 0.65 * conf
          const others = KINDS.map((q) => q.k).filter((k) => k !== it.kind)
          it.conf = conf
          it.pred = ok ? it.kind : others[Math.floor(Math.random() * others.length)]
        }
        if ((it.state === 'belt' || it.state === 'claimed') && it.x > W + 24) {
          it.state = 'done'; s.processed++; s.missed++; s.score -= 5
          s.fx.push({ x: W - 70, y: BELT_Y - 40, text: '−5 missed', color: '#fbbf24', t: 0 }); sfx.bad()
          if (s.arm.target === it) { s.arm.target = null; s.arm.phase = 'return' }
        }
      }
      // gantry robot
      const a = s.arm
      const move = (tx: number, sp: number) => { const d = tx - a.x; a.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt); return Math.abs(tx - a.x) < 3 }
      if (a.phase === 'idle') {
        const cand = s.items.filter((i) => i.state === 'belt' && i.pred && (i.conf as number) >= s.th && i.x > 200 && i.x < 500).sort((p, q) => q.x - p.x)[0]
        if (cand) { cand.state = 'claimed'; a.target = cand; a.phase = 'reach' }
      } else if (a.phase === 'reach' && a.target) {
        if (move(a.target.x, 560)) a.phase = 'lower'
      } else if (a.phase === 'lower' && a.target) {
        a.x = a.target.x
        a.grip = Math.min(BELT_Y - 38, a.grip + 620 * dt)
        if (a.grip >= BELT_Y - 38) { a.phase = 'grab'; a.timer = 0.12 }
      } else if (a.phase === 'grab' && a.target) {
        a.x = a.target.x
        a.timer -= dt
        if (a.timer <= 0) { a.target.state = 'carried'; a.phase = 'lift'; sfx.click() }
      } else if (a.phase === 'lift' && a.target) {
        a.grip = Math.max(RAIL_Y, a.grip - 720 * dt)
        a.target.x = a.x; a.target.y = a.grip + 36
        if (a.grip <= RAIL_Y) a.phase = 'carry'
      } else if (a.phase === 'carry' && a.target) {
        const done = move(binX(a.target.pred as Kind), 520)
        a.target.x = a.x; a.target.y = a.grip + 36
        if (done) { resolveAuto(a.target); a.target = null; a.phase = 'return' }
      } else if (a.phase === 'return') {
        if (move(320, 520)) a.phase = 'idle'
        const cand = s.items.find((i) => i.state === 'belt' && i.pred && (i.conf as number) >= s.th && i.x > 200 && i.x < 500)
        if (cand) a.phase = 'idle'
      }
      s.fx.forEach((f) => { f.t += dt; f.y -= 22 * dt })
      s.fx = s.fx.filter((f) => f.t < 1.2)
      s.items = s.items.filter((i) => i.state !== 'done' || false)
      if (s.spawned === TOTAL && s.items.length === 0 && s.processed >= TOTAL) {
        s.running = false; s.done = true
        if (s.score >= PASS_SCORE) markSolved('p-waste')
      }
    }

    const drawItem = (k: Kind, x: number, y: number) => {
      ctx.save(); ctx.translate(x, y)
      const c = KINDS.find((q) => q.k === k)!.color
      ctx.fillStyle = c; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5
      if (k === 'plastic') { ctx.fillRect(-7, -4, 14, 22); ctx.fillRect(-4, -14, 8, 10); ctx.fillStyle = '#0b1220'; ctx.fillRect(-4, -18, 8, 4) }
      else if (k === 'paper') { ctx.fillRect(-14, -3, 28, 20); ctx.fillStyle = '#64748b'; for (let i = 0; i < 3; i++) ctx.fillRect(-9, 1 + i * 5, 18, 1.5) }
      else if (k === 'metal') { ctx.fillRect(-9, -8, 18, 24); ctx.fillStyle = '#475569'; ctx.fillRect(-9, -8, 18, 3); ctx.fillRect(-9, 13, 18, 3) }
      else if (k === 'organic') { ctx.beginPath(); ctx.arc(0, 6, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#166534'; ctx.fillRect(-1, -8, 3, 7) }
      else { ctx.globalAlpha = 0.85; ctx.fillRect(-10, -2, 20, 20); ctx.fillRect(-6, -10, 12, 8); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-7, 2, 3, 12) }
      ctx.restore()
    }

    const draw = () => {
      const s = sim.current
      const g = ctx.createLinearGradient(0, 0, 0, H)
      g.addColorStop(0, '#050d1c'); g.addColorStop(1, '#091a33')
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
      // bins
      KINDS.forEach((q) => {
        const x = binX(q.k)
        ctx.fillStyle = 'rgba(14,30,56,.9)'; ctx.strokeStyle = q.color; ctx.lineWidth = 1.5
        ctx.fillRect(x - 52, 8, 104, 44); ctx.strokeRect(x - 52, 8, 104, 44)
        ctx.fillStyle = q.color; ctx.font = '600 12px ui-sans-serif, system-ui'; ctx.textAlign = 'center'
        ctx.fillText(`${KINDS.indexOf(q) + 1} · ${q.label}`, x, 27)
        ctx.fillStyle = '#cfe3fb'; ctx.font = '11px ui-monospace, monospace'; ctx.fillText(`${s.bins[q.k]}`, x, 44)
      })
      // rail
      ctx.strokeStyle = '#2b4a78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, RAIL_Y - 14); ctx.lineTo(W - 20, RAIL_Y - 14); ctx.stroke()
      // belt
      ctx.fillStyle = '#0c1a30'; ctx.fillRect(0, BELT_Y, W, 30)
      ctx.strokeStyle = '#1e3a64'; ctx.lineWidth = 2; ctx.strokeRect(0, BELT_Y, W, 30)
      const off = ((s.t * SPEED) % 24 + 24) % 24
      ctx.strokeStyle = 'rgba(56,189,248,.35)'; ctx.lineWidth = 1.5
      for (let x = -24 + off; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, BELT_Y + 6); ctx.lineTo(x + 8, BELT_Y + 15); ctx.lineTo(x, BELT_Y + 24); ctx.stroke() }
      // scanner gate
      ctx.strokeStyle = 'rgba(34,211,238,.8)'; ctx.lineWidth = 2
      ctx.strokeRect(GATE[0], BELT_Y - 92, GATE[1] - GATE[0], 92)
      ctx.fillStyle = 'rgba(34,211,238,.07)'; ctx.fillRect(GATE[0], BELT_Y - 92, GATE[1] - GATE[0], 92)
      const sy = BELT_Y - 92 + ((Math.sin(performance.now() / 280) + 1) / 2) * 92
      ctx.strokeStyle = 'rgba(165,243,252,.9)'; ctx.beginPath(); ctx.moveTo(GATE[0], sy); ctx.lineTo(GATE[1], sy); ctx.stroke()
      ctx.fillStyle = '#67e8f9'; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'left'
      ctx.fillText('VISION SCAN (simulated)', GATE[0] + 4, BELT_Y - 98)
      // items + detection boxes
      const rt = s.running ? reviewTarget() : undefined
      for (const it of s.items) {
        drawItem(it.kind, it.x, it.y)
        if (it.pred && it.state !== 'carried') {
          const flagged = (it.conf as number) < s.th
          const col = flagged ? '#fbbf24' : '#34d399'
          ctx.strokeStyle = col; ctx.lineWidth = 1.5
          ctx.strokeRect(it.x - 22, it.y - 22, 44, 46)
          ctx.fillStyle = col; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'center'
          ctx.fillText(`${it.pred} ${Math.round((it.conf as number) * 100)}%`, it.x, it.y - 27)
          if (flagged) { ctx.fillText('REVIEW', it.x, it.y + 38) }
          if (rt && rt.id === it.id) { ctx.setLineDash([4, 3]); ctx.strokeStyle = '#fff'; ctx.strokeRect(it.x - 27, it.y - 31, 54, 64); ctx.setLineDash([]) }
        }
      }
      // gantry carriage + gripper
      const a = s.arm
      ctx.fillStyle = '#1f3b66'; ctx.fillRect(a.x - 16, RAIL_Y - 22, 32, 16)
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x, RAIL_Y - 6); ctx.lineTo(a.x, a.grip + 8); ctx.stroke()
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(a.x - 12, a.grip + 8, 24, 5)
      ctx.fillRect(a.x - 12, a.grip + 8, 4, 14); ctx.fillRect(a.x + 8, a.grip + 8, 4, 14)
      // effects
      s.fx.forEach((f) => { ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2); ctx.fillStyle = f.color; ctx.font = '600 13px ui-sans-serif, system-ui'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1 })
      // overlay
      if (!s.running) {
        ctx.fillStyle = 'rgba(3,8,18,.72)'; ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = '#e6f1ff'; ctx.textAlign = 'center'; ctx.font = '600 20px ui-sans-serif, system-ui'
        ctx.fillText(s.done ? (s.score >= PASS_SCORE ? 'Run complete — system calibrated' : 'Run complete — try a different threshold') : 'Smart Waste Sorting · Simulation', W / 2, H / 2 - 8)
        ctx.fillStyle = '#8fa8c8'; ctx.font = '13px ui-sans-serif, system-ui'
        ctx.fillText(s.done ? `Score ${s.score} (target ${PASS_SCORE}+)` : 'Press Start or Space', W / 2, H / 2 + 16)
      }
    }

    const loop = (now: number) => {
      let acc = Math.min(0.5, (now - last) / 1000)
      const dt = acc
      last = now
      while (acc > 0) { const step = Math.min(acc, 1 / 60); update(step); acc -= step } // fixed sub-steps: same game speed at any frame rate
      draw()
      hudT += dt
      if (hudT > 0.12) {
        hudT = 0
        const s = sim.current
        setHud({ score: s.score, processed: s.processed, auto: s.auto, manual: s.manual, missed: s.missed, correct: s.correct, wrong: s.wrong, running: s.running, done: s.done, review: !!reviewTarget() })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [markSolved])

  const onCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const s = sim.current
    const near = s.items.filter((i) => i.state === 'belt' && i.pred && (i.conf as number) < s.th).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]
    if (near && Math.abs(near.x - x) < 40) { s.targetId = near.id; sfx.click() }
  }

  return (
    <div className="game waste">
      <p className="game-meta">
        Simulation inspired by the Smart Waste Management project (AI vision). Detections and the robot are simulated —
        not the real system’s model or results.
      </p>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="waste-canvas"
        onPointerDown={onCanvas}
        role="img"
        aria-label={`Waste sorting simulation. Score ${hud.score}. ${hud.processed} of ${TOTAL} items processed.`}
      />
      <div className="waste-row">
        <button className="btn btn-primary" onClick={start} disabled={hud.running}>{hud.done ? 'Run again' : 'Start run'}</button>
        <label className="game-slider waste-th">
          Auto-sort confidence threshold: {Math.round(th * 100)}%
          <input type="range" min="0.5" max="0.95" step="0.01" value={th} onChange={(e) => setTh(Number(e.target.value))} />
        </label>
      </div>
      <p className="game-meta">
        Items the robot is confident about are sorted automatically (green). Low-confidence items are flagged <b>REVIEW</b> (amber) — classify
        them yourself with the buttons or keys 1–5 (click an item to choose which). Raising the threshold means fewer auto-sorting mistakes but more manual work.
      </p>
      <div className="game-options" role="group" aria-label="Manual classification">
        {KINDS.map((q, i) => (
          <button key={q.k} className="btn" style={{ borderColor: q.color }} disabled={!hud.running || !hud.review} onClick={() => classify(q.k)}>
            {i + 1} · {q.label}
          </button>
        ))}
      </div>
      <p className={`game-status ${hud.score >= PASS_SCORE ? 'ok' : ''}`} role="status">
        Score {hud.score} · Processed {hud.processed}/{TOTAL} · Auto {hud.auto} · Manual {hud.manual} · Missed {hud.missed}
        {hud.done && ` · Correct ${hud.correct}, wrong ${hud.wrong}`}
        {hud.done && hud.score >= PASS_SCORE && ' — mission objective complete'}
      </p>
    </div>
  )
}
