import { useEffect, useMemo, useState } from 'react'
import { tokens } from '../world/layout'
import { useStore } from '../state/store'
import { sfx } from '../state/audio'
import { tokenFacts } from '../data/content'

const QUESTIONS = [
  { task: 'Detect objects in an image or video stream', options: ['YOLOv8', 'MongoDB', 'MySQL'], answer: 'YOLOv8' },
  { task: 'Track face and hand landmarks', options: ['FastAPI', 'MediaPipe', 'MySQL'], answer: 'MediaPipe' },
  { task: 'Build a component-based web UI', options: ['React', 'Dlib', 'OpenCV'], answer: 'React' },
  { task: 'Serve a Python backend as a REST API', options: ['OpenCV', 'TypeScript', 'FastAPI'], answer: 'FastAPI' },
  { task: 'Store flexible, document-style data', options: ['MongoDB', 'C++', 'Dlib'], answer: 'MongoDB' },
]

export function ModelMatch() {
  const markSolved = useStore((s) => s.markSolved)
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const done = i >= QUESTIONS.length
  useEffect(() => { if (done && score >= 4) markSolved('match') }, [done, score, markSolved])
  if (done) {
    return (
      <div className="game">
        <p className="game-score">Score: {score} / {QUESTIONS.length}</p>
        <button className="btn" onClick={() => { setI(0); setScore(0); setPicked(null) }}>Play again</button>
      </div>
    )
  }
  const q = QUESTIONS[i]
  const choose = (o: string) => {
    if (picked) return
    setPicked(o)
    if (o === q.answer) { setScore((s) => s + 1); sfx.good() } else sfx.bad()
  }
  return (
    <div className="game">
      <p className="game-meta">Question {i + 1} of {QUESTIONS.length}</p>
      <p className="game-task">{q.task}</p>
      <div className="game-options" role="group" aria-label="Answer options">
        {q.options.map((o) => (
          <button key={o} className={`btn ${picked ? (o === q.answer ? 'btn-ok' : o === picked ? 'btn-bad' : '') : ''}`} onClick={() => choose(o)} aria-pressed={picked === o}>
            {o}
          </button>
        ))}
      </div>
      {picked && (
        <button className="btn btn-primary" onClick={() => { setI(i + 1); setPicked(null) }}>
          {i + 1 === QUESTIONS.length ? 'See score' : 'Next'}
        </button>
      )}
    </div>
  )
}

/** Synthetic eye-closure signal. A concept demo only — no real data, no accuracy claims. */
const SIGNAL = Array.from({ length: 80 }, (_, k) => {
  const blink = k % 27 > 20 ? 0.12 : 0
  const droop = k > 50 && k < 68 ? 0.1 : 0
  return Math.max(0.05, 0.32 + Math.sin(k * 0.6) * 0.015 - blink - droop)
})

export function ThresholdTuner() {
  const markSolved = useStore((s) => s.markSolved)
  const [t, setT] = useState(0.2)
  const run = useMemo(() => {
    let best = 0
    let cur = 0
    SIGNAL.forEach((v) => { cur = v < t ? cur + 1 : 0; best = Math.max(best, cur) })
    return best
  }, [t])
  const alert = run >= 8
  useEffect(() => { if (alert) markSolved('tuner') }, [alert, markSolved])
  const pts = SIGNAL.map((v, k) => `${(k / (SIGNAL.length - 1)) * 300},${70 - v * 150}`).join(' ')
  return (
    <div className="game">
      <p className="game-meta">Synthetic data · concept demo, not a measured result</p>
      <svg viewBox="0 0 300 80" className="chart" role="img" aria-label="Synthetic eye openness signal with a threshold line">
        <polyline points={pts} fill="none" stroke="#22d3ee" strokeWidth="1.5" />
        <line x1="0" x2="300" y1={70 - t * 150} y2={70 - t * 150} stroke="#e0f2fe" strokeDasharray="4 3" />
      </svg>
      <label className="game-slider">
        Threshold: {t.toFixed(2)}
        <input type="range" min="0.1" max="0.3" step="0.01" value={t} onChange={(e) => setT(Number(e.target.value))} />
      </label>
      <p className={`game-status ${alert ? 'bad' : 'ok'}`} role="status">
        Longest low run: {run} frames — {alert ? 'drowsiness flag raised (8+ frames)' : 'no flag'}
      </p>
    </div>
  )
}

/* ---------- Neuron Trainer: tune w1, w2, b until a single neuron classifies every point ---------- */
const POINTS = (() => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const pts: { x: number; y: number; c: 0 | 1 }[] = []
  while (pts.length < 16) {
    const x = rnd()
    const y = rnd()
    const v = x + 0.6 * y - 0.1
    if (Math.abs(v) > 0.2) pts.push({ x, y, c: v > 0 ? 1 : 0 })
  }
  return pts
})()

export function NeuronTrainer() {
  const markSolved = useStore((s) => s.markSolved)
  const [w1, setW1] = useState(-0.5)
  const [w2, setW2] = useState(0.3)
  const [b, setB] = useState(0.4)
  const preds = POINTS.map((p) => (w1 * p.x + w2 * p.y + b > 0 ? 1 : 0))
  const right = POINTS.filter((p, i) => p.c === preds[i]).length
  const solved = right === POINTS.length
  useEffect(() => { if (solved) markSolved('neuron') }, [solved, markSolved])
  let line: [number, number, number, number] | null = null
  if (Math.abs(w2) > 0.02) line = [-1.2, -(w1 * -1.2 + b) / w2, 1.2, -(w1 * 1.2 + b) / w2]
  else if (Math.abs(w1) > 0.02) line = [-b / w1, -1.2, -b / w1, 1.2]
  const sx = (v: number) => (v + 1.2) * 100
  const sy = (v: number) => (1.2 - v) * 100
  const slider = (label: string, v: number, set: (n: number) => void, min: number, max: number) => (
    <label className="game-slider">
      {label}: {v.toFixed(2)}
      <input type="range" min={min} max={max} step="0.05" value={v} onChange={(e) => set(Number(e.target.value))} />
    </label>
  )
  return (
    <div className="game">
      <p className="game-meta">A neuron predicts class 1 when w₁·x + w₂·y + b &gt; 0. Move the decision line until every point is on the correct side.</p>
      <svg viewBox="0 0 240 240" className="chart neuron-chart" role="img" aria-label={`${right} of ${POINTS.length} points classified correctly`}>
        <rect width="240" height="240" fill="rgba(2,8,20,.6)" />
        {line && <line x1={sx(line[0])} y1={sy(line[1])} x2={sx(line[2])} y2={sy(line[3])} stroke="#e0f2fe" strokeWidth="1.5" strokeDasharray="5 3" />}
        {POINTS.map((p, i) => (
          <g key={i}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r="6" fill={p.c ? '#22d3ee' : '#818cf8'} opacity={preds[i] === p.c ? 1 : 0.35} stroke={preds[i] === p.c ? '#34d399' : '#f87171'} strokeWidth="2" />
          </g>
        ))}
      </svg>
      {slider('w₁', w1, setW1, -2, 2)}
      {slider('w₂', w2, setW2, -2, 2)}
      {slider('bias b', b, setB, -1, 1)}
      <p className={`game-status ${solved ? 'ok' : ''}`} role="status">
        Accuracy: {right}/{POINTS.length} {solved ? '— the neuron is trained. Puzzle solved!' : ''}
      </p>
    </div>
  )
}

/* ---------- ML Pipeline: reorder the stages ---------- */
const STAGES = ['Collect data', 'Clean & label the data', 'Split into train / test sets', 'Train the model', 'Evaluate on unseen data', 'Deploy & monitor']
const START = [3, 5, 1, 4, 0, 2]

export function PipelinePuzzle() {
  const markSolved = useStore((s) => s.markSolved)
  const [order, setOrder] = useState(START)
  const [checked, setChecked] = useState(false)
  const inPlace = order.filter((v, i) => v === i).length
  const solved = inPlace === STAGES.length
  useEffect(() => { if (solved) markSolved('pipeline') }, [solved, markSolved])
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= order.length) return
    const n = [...order]
    ;[n[i], n[j]] = [n[j], n[i]]
    setOrder(n)
    setChecked(false)
    sfx.click()
  }
  return (
    <div className="game">
      <p className="game-meta">Use the arrows to put the workflow in the right order, first step at the top.</p>
      <ol className="pipeline">
        {order.map((v, i) => (
          <li key={v} className={checked ? (v === i ? 'pl-ok' : 'pl-bad') : ''}>
            <span>{STAGES[v]}</span>
            <span className="pl-btns">
              <button className="chip" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move “${STAGES[v]}” up`}>↑</button>
              <button className="chip" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move “${STAGES[v]}” down`}>↓</button>
            </span>
          </li>
        ))}
      </ol>
      <div className="game-options">
        <button className="btn btn-primary" onClick={() => { setChecked(true); solved ? sfx.good() : sfx.bad() }}>Check order</button>
        <button className="btn" onClick={() => { setOrder(START); setChecked(false) }}>Shuffle</button>
      </div>
      <p className={`game-status ${solved ? 'ok' : ''}`} role="status">
        {solved ? 'Pipeline rebuilt — puzzle solved!' : checked ? `${inPlace} of ${STAGES.length} stages in the right place.` : ''}
      </p>
    </div>
  )
}

/* ---------- Pair Finder: pick two numbers that sum to the target ---------- */
const ROUNDS = [
  { nums: [4, 17, 9, 25, 13, 6], target: 22 },
  { nums: [3, 8, 21, 14, 5, 19], target: 22 },
  { nums: [12, 7, 31, 18, 2, 25, 9], target: 34 },
]

export function PairFinder() {
  const markSolved = useStore((s) => s.markSolved)
  const [round, setRound] = useState(0)
  const [sel, setSel] = useState<number[]>([])
  const [msg, setMsg] = useState('')
  const done = round >= ROUNDS.length
  useEffect(() => { if (done) markSolved('pairs') }, [done, markSolved])
  if (done) {
    return (
      <div className="game">
        <p className="game-status ok" role="status">All {ROUNDS.length} rounds solved!</p>
        <p className="game-meta">Optimal approach: a single pass with a hash map — store each number’s complement as you go (O(n) time).</p>
        <button className="btn" onClick={() => { setRound(0); setSel([]); setMsg('') }}>Play again</button>
      </div>
    )
  }
  const r = ROUNDS[round]
  const pick = (i: number) => {
    sfx.click()
    const n = sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i].slice(-2)
    setSel(n)
    if (n.length === 2) {
      if (r.nums[n[0]] + r.nums[n[1]] === r.target) { sfx.good(); setMsg(`${r.nums[n[0]]} + ${r.nums[n[1]]} = ${r.target} ✓`); setTimeout(() => { setRound((x) => x + 1); setSel([]); setMsg('') }, 700) }
      else { sfx.bad(); setMsg(`${r.nums[n[0]]} + ${r.nums[n[1]]} = ${r.nums[n[0]] + r.nums[n[1]]}, not ${r.target}`) }
    } else setMsg('')
  }
  return (
    <div className="game">
      <p className="game-meta">Round {round + 1} of {ROUNDS.length}</p>
      <p className="game-task">Find two numbers that add up to <b>{r.target}</b></p>
      <div className="game-options" role="group" aria-label="Numbers">
        {r.nums.map((n, i) => (
          <button key={i} className={`btn num ${sel.includes(i) ? 'btn-ok' : ''}`} aria-pressed={sel.includes(i)} onClick={() => pick(i)}>{n}</button>
        ))}
      </div>
      <p className="game-status" role="status">{msg}</p>
    </div>
  )
}

export function Archive() {
  const collected = useStore((s) => s.collected)
  const reset = useStore((s) => s.resetProgress)
  const got = tokens.filter((t) => collected.includes(t.id))
  void tokenFacts
  return (
    <div className="game">
      <p className="game-meta">{got.length} of {tokens.length} data shards recovered</p>
      {got.length === 0 ? (
        <p>No shards yet. Each zone hides different data shards — explore, and try jumping onto pedestals.</p>
      ) : (
        <ul className="archive">{got.map((t) => <li key={t.id}>{t.fact}</li>)}</ul>
      )}
      <button className="btn" onClick={reset}>Reset all progress</button>
    </div>
  )
}
