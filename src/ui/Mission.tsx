import { useShallow } from 'zustand/react/shallow'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../state/store'
import { beginMission, replayStory } from '../state/actions'
import { achievements, missionDone, missions, objectiveStates, STORY } from '../data/missions'
import { cam, input, player } from '../state/engine'
import { gates, itemById, zones } from '../world/layout'
import { links } from '../data/content'
import { toggleMute, isMuted, sfx } from '../state/audio'
import { Joystick } from './Controls'

export function StoryIntro() {
  const cinematic = useStore((s) => s.cinematic)
  const ending = useStore((s) => s.ending)
  const reduced = useStore((s) => s.reduced)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!cinematic || ending) { setN(0); return }
    const id = window.setInterval(() => setN((v) => Math.min(v + 1, STORY.length + 1)), reduced ? 100 : 1300)
    return () => window.clearInterval(id)
  }, [cinematic, ending, reduced])
  if (!cinematic || ending) return null
  return (
    <div className="story" role="dialog" aria-modal="true" aria-label="Mission briefing" data-nodrag>
      <div className="story-inner">
        <motion.p className="kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }}>Incoming transmission</motion.p>
        <motion.h1 initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.14em' }} transition={{ duration: 2 }}>
          MISSION: BUILDING INTELLIGENCE
        </motion.h1>
        <div aria-live="polite">
          {STORY.slice(0, n).map((l, i) => (
            <motion.p key={i} className="story-line" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{l}</motion.p>
          ))}
        </div>
        <div className="boot-actions" style={{ marginTop: 24 }}>
          <button className="btn btn-primary btn-lg" onClick={beginMission} autoFocus>Begin mission</button>
        </div>
        <p className="boot-keys">Walk · Run (Shift) · Jump (Space) · Inspect (E)</p>
      </div>
    </div>
  )
}

export function Tracker() {
  const { zone, visited, solved, completed, trackerOpen } = useStore(useShallow((s) => ({ zone: s.zone, visited: s.visited, solved: s.solved, completed: s.completed, trackerOpen: s.trackerOpen })))
  const m = missions[zone]
  const states = objectiveStates(m, visited, solved)
  const done = completed.includes(zone) || missionDone(m, visited, solved)
  return (
    <aside className="tracker" data-nodrag aria-label="Current mission">
      <button className="tracker-head" onClick={() => useStore.setState({ trackerOpen: !trackerOpen })} aria-expanded={trackerOpen}>
        <span className="kicker">Mission {zone + 1}/6 {done && '· restored'}</span>
        <strong>{m.title}</strong>
      </button>
      {trackerOpen && (
        <>
          <p className="tracker-story">{m.story}</p>
          <ul>
            {states.map(({ obj, done: d, have, total }) => (
              <li key={obj.id} className={d ? 'obj-done' : ''}>
                <span aria-hidden="true">{d ? '✔' : '○'}</span> {obj.text}
                {total > 1 && !d && <em> ({have}/{total})</em>}
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  )
}

/** Arrow pointing to the nearest unfinished objective (or the next portal when the mission is done). */
export function Compass() {
  const arrow = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const s = useStore.getState()
      const m = missions[s.zone]
      let tx: number | null = null
      let tz: number | null = null
      let name = ''
      const open = objectiveStates(m, s.visited, s.solved).find((o) => !o.done)
      if (open) {
        const pool = open.obj.kind === 'inspect' ? s.visited : s.solved
        let best = Infinity
        for (const id of open.obj.need) {
          if (pool.includes(id)) continue
          const it = itemById.get(id)
          if (!it) continue
          const d = Math.hypot(it.x - player.pos.x, it.z - player.pos.z)
          if (d < best) { best = d; tx = it.x; tz = it.z; name = it.label }
        }
      } else {
        const g = gates.find((q) => q.from === s.zone && q.forward)
        if (g) { tx = g.x; tz = g.z; name = g.label }
      }
      if (tx !== null && tz !== null && arrow.current && label.current) {
        const dx = tx - player.pos.x
        const dz = tz - player.pos.z
        const rel = Math.atan2(dx, dz) - (cam.yaw + cam.extraYaw + Math.PI)
        arrow.current.style.transform = `rotate(${(-rel * 180) / Math.PI}deg)`
        label.current.textContent = `${name} · ${Math.round(Math.hypot(dx, dz))} m`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="compass" aria-hidden="true">
      <div ref={arrow} className="compass-arrow">▲</div>
      <span ref={label} />
    </div>
  )
}

export function MissionCard() {
  const card = useStore((s) => s.missionCard)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!card) return
    setShow(true)
    const id = window.setTimeout(() => setShow(false), 4200)
    return () => window.clearTimeout(id)
  }, [card])
  const m = card ? missions[card.zone] : null
  return (
    <AnimatePresence>
      {show && m && (
        <motion.div key={card!.n} className="mcard" role="status" initial={{ opacity: 0, scale: 0.94, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
          <p className="kicker">System restored · Mission {m.zone + 1}/6</p>
          <h3>{m.title}</h3>
          <strong>{m.discovery.title}</strong>
          <p>{m.discovery.text}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function MissionLog() {
  const { logOpen, visited, solved, completed, achievements: won, resetProgress } = useStore()
  if (!logOpen) return null
  const close = () => useStore.setState({ logOpen: false })
  return (
    <div className="panel-backdrop" data-nodrag onClick={close}>
      <div className="panel panel-wide" role="dialog" aria-modal="true" aria-label="Mission log" onClick={(e) => e.stopPropagation()}>
        <button className="panel-x" onClick={close} aria-label="Close (Esc)">✕</button>
        <p className="kicker">Mission log</p>
        <h2>Missions · Achievements · Discoveries</h2>
        <h3 className="log-h">Missions ({completed.length}/6)</h3>
        <ul className="log-list">
          {missions.map((m, i) => (
            <li key={m.title} className={completed.includes(i) ? 'obj-done' : ''}>
              <span aria-hidden="true">{completed.includes(i) ? '✔' : '○'}</span> <strong>{m.title}</strong> — {zones[m.zone].name}
              {!completed.includes(i) && <em> · {objectiveStates(m, visited, solved).filter((o) => o.done).length}/{m.objectives.length} objectives</em>}
            </li>
          ))}
        </ul>
        <h3 className="log-h">Discoveries ({completed.length}/6)</h3>
        <ul className="log-list">
          {missions.map((m, i) =>
            completed.includes(i) ? (
              <li key={m.title}><strong>{m.discovery.title}.</strong> {m.discovery.text}</li>
            ) : (
              <li key={m.title} className="locked">🔒 Locked — complete “{m.title}”</li>
            ),
          )}
        </ul>
        <h3 className="log-h">Achievements ({won.length}/{achievements.length})</h3>
        <ul className="log-list ach">
          {achievements.map((a) => (
            <li key={a.id} className={won.includes(a.id) ? 'obj-done' : 'locked'}>
              <span aria-hidden="true">{won.includes(a.id) ? '★' : '☆'}</span> <strong>{a.title}</strong> — {a.desc}
            </li>
          ))}
        </ul>
        <div className="panel-actions">
          <button className="btn" onClick={() => { close(); replayStory() }}>Replay story</button>
          <button className="btn" onClick={() => { if (window.confirm('Reset all progress?')) resetProgress() }}>Reset progress</button>
        </div>
      </div>
    </div>
  )
}

export function Ending() {
  const ending = useStore((s) => s.ending)
  if (!ending) return null
  const keep = () => useStore.setState({ ending: false, cinematic: false })
  return (
    <div className="story ending" role="dialog" aria-modal="true" aria-label="Mission complete" data-nodrag>
      <div className="story-inner">
        <p className="kicker">All six systems restored</p>
        <h1>INTELLIGENCE ONLINE</h1>
        <p className="story-line">The network is awake again. The engineer behind it is Harikrishnan K. — AI/ML Developer & Software Engineer, open to connecting.</p>
        <div className="boot-actions" style={{ marginTop: 20 }}>
          <a className="btn btn-primary btn-lg" href={`mailto:${links.email}`}>Email me</a>
          <a className="btn btn-lg" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
          <a className="btn btn-lg" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <a className="btn btn-lg" href={links.leetcode} target="_blank" rel="noopener noreferrer">LeetCode ↗</a>
        </div>
        <div className="boot-actions" style={{ marginTop: 12 }}>
          <button className="btn" onClick={keep} autoFocus>Keep exploring</button>
          <button className="btn" onClick={() => useStore.getState().setMode('recruiter')}>Quick profile</button>
        </div>
      </div>
    </div>
  )
}

export function MuteButton() {
  const [m, setM] = useState(isMuted())
  return (
    <button className="chip" onClick={() => { setM(toggleMute()); sfx.click() }} aria-pressed={m} aria-label={m ? 'Unmute sound' : 'Mute sound'} title="Sound (M)">
      {m ? '🔇' : '🔊'}
    </button>
  )
}

export function QualityButton() {
  const q = useStore((s) => s.quality)
  return (
    <button className="chip" onClick={() => useStore.getState().cycleQuality()} title="Visual effects quality" aria-label={`Visual effects: ${q}. Change`}>
      FX·{q === 'high' ? 'High' : q === 'low' ? 'Mid' : 'Off'}
    </button>
  )
}

export function TouchPad() {
  return (
    <>
      <Joystick />
      <div className="touch-btns" data-nodrag>
        <button
          className="btn touch-btn"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); input.jump = true; input.jumpHeld = true }}
          onPointerUp={() => { input.jumpHeld = false }}
          onPointerCancel={() => { input.jumpHeld = false }}
          aria-label="Jump (tap again in the air to double jump, hold to glide)"
        >
          Jump
        </button>
        <button className="btn touch-btn" onPointerDown={() => { input.dash = true }} aria-label="Dash">Dash</button>
        <button
          className="btn touch-btn"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); input.run = true }}
          onPointerUp={() => { input.run = false }}
          onPointerCancel={() => { input.run = false }}
          aria-label="Hold to run"
        >
          Run
        </button>
      </div>
    </>
  )
}
