import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../state/store'
import { cam } from '../state/engine'
import { setFinaleAudio, sfx } from '../state/audio'
import { titleFor, xpInfo } from '../state/xp'
import { achievements, certifications, education, links, profile, projects, resumeFile, skillGroups } from '../data/content'
import { tokens } from '../world/layout'
import MusicWave from './MusicWave'

const ease = [0.16, 1, 0.3, 1] as const

/** Fireworks over the finale (canvas, lighter on phones). */
function Fireworks({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv || !on) return
    const g = cv.getContext('2d')
    if (!g) return
    let w = 0, h = 0
    const resize = () => { w = cv.width = window.innerWidth; h = cv.height = window.innerHeight }
    resize()
    window.addEventListener('resize', resize)
    const lite = window.matchMedia('(pointer: coarse)').matches
    const ps: { x: number; y: number; vx: number; vy: number; life: number; c: string; s: number }[] = []
    const burst = () => {
      const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.1 + Math.random() * 0.4), hue = Math.random() * 360
      const n = lite ? 34 : 68
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.1, sp = 2 + Math.random() * 4.2
        ps.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2 + Math.random() * 0.7, c: `hsl(${hue + Math.random() * 40},100%,${62 + Math.random() * 18}%)`, s: 1.5 + Math.random() * 1.5 })
      }
      sfx.pop()
    }
    let raf = 0, last = performance.now(), acc = 0.6
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) { last = now; return }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      acc += dt
      if (acc > 0.9) { acc = 0; burst() }
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = 'rgba(0,0,0,0.2)'
      g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'lighter'
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.x += p.vx * dt * 60; p.y += p.vy * dt * 60
        p.vy += 0.05 * dt * 60; p.vx *= 0.985
        p.life -= dt
        if (p.life <= 0) { ps.splice(i, 1); continue }
        g.globalAlpha = Math.min(1, p.life / 0.6)
        g.fillStyle = p.c
        g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill()
      }
      g.globalAlpha = 1
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); g.clearRect(0, 0, w, h) }
  }, [on])
  return <canvas ref={ref} className="finale-fw" aria-hidden="true" />
}

const Card = ({ title, i, children }: { title: string; i: number; children: ReactNode }) => (
  <motion.div className="finale-card" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 + i * 0.16, ease }}>
    <h3>{title}</h3>
    {children}
  </motion.div>
)

/** The grand finale: plays when every mission is complete. */
export default function Finale() {
  const ending = useStore((s) => s.ending)
  const st = useStore(useShallow((s) => ({ shards: s.collected.length, orbs: s.orbs.length, sky: s.sky.length, xp: s.xp })))
  const [act, setAct] = useState(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    if (!ending) { setAct(0); return }
    setFinaleAudio(true)
    sfx.riser(4)
    gsap.killTweensOf(cam)
    cam.extraDist = 30; cam.extraPitch = 0.42; cam.extraYaw = 0
    gsap.to(cam, { extraYaw: Math.PI * 4, duration: 70, ease: 'none' })
    const times = [0, 4200, 9500, 15500, 27000, 34000]
    timers.current = times.map((t, i) => window.setTimeout(() => {
      setAct(i)
      if (i === 1) sfx.fanfare()
      if (i === 2) sfx.impact(0.9)
      if (i === 5) sfx.win()
    }, t))
    return () => { timers.current.forEach(clearTimeout); setFinaleAudio(false); gsap.killTweensOf(cam) }
  }, [ending])

  if (!ending) return null
  const skip = () => { timers.current.forEach(clearTimeout); setAct(5) }
  const settle = () => gsap.to(cam, { extraYaw: 0, extraDist: 0, extraPitch: 0, duration: 1.6, ease: 'power3.inOut' })
  const keep = () => { settle(); useStore.setState({ ending: false, cinematic: false }) }
  const replay = () => { useStore.setState({ ending: false }); window.setTimeout(() => useStore.setState({ ending: true }), 80) }
  const lv = xpInfo(st.xp).level
  const name = profile.name.replace('.', '').toUpperCase()

  return (
    <div className="finale" role="dialog" aria-modal="true" aria-label="Mission complete" data-nodrag>
      <Fireworks on={act >= 1} />
      <div className="finale-vignette" />
      {act < 5 && <button className="finale-skip chip" onClick={skip}>Skip ›</button>}
      <div className="finale-stage">
        <AnimatePresence mode="wait">
          {act === 0 && (
            <motion.div key="a0" className="finale-act" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}>
              <p className="kicker">Transmission received</p>
              <h2 className="finale-sm">ALL SIX SYSTEMS RESTORED</h2>
            </motion.div>
          )}
          {act === 1 && (
            <motion.div key="a1" className="finale-act" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.8 }}>
              <motion.h1 className="finale-big" initial={{ letterSpacing: '0.7em', opacity: 0 }} animate={{ letterSpacing: '0.12em', opacity: 1 }} transition={{ duration: 2.4, ease }}>INTELLIGENCE<br />ONLINE</motion.h1>
              <p className="story-line">The network is awake again.</p>
            </motion.div>
          )}
          {act === 2 && (
            <motion.div key="a2" className="finale-act" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.8 }}>
              <p className="kicker">The engineer behind it</p>
              <motion.h1 className="finale-name" initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1.6, ease }}>{name}</motion.h1>
              <p className="finale-role">{profile.role} · B.E. CSE (AI &amp; ML) · Sri Eshwar College of Engineering</p>
            </motion.div>
          )}
          {act === 3 && (
            <motion.div key="a3" className="finale-act finale-wide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6 }}>
              <p className="kicker">Everything you uncovered</p>
              <div className="finale-grid">
                <Card title="Education" i={0}>{education.map((e) => <p key={e.id}><b>{e.title}</b><br />{e.lines.join(' · ')}</p>)}</Card>
                <Card title="Skills" i={1}>{skillGroups.map((g) => <p key={g.id}><b>{g.title}:</b> {g.items.join(', ')}</p>)}</Card>
                <Card title="Projects" i={2}>{projects.map((p) => <p key={p.id}><b>{p.title}</b></p>)}</Card>
                <Card title="Achievements" i={3}>{achievements.map((a) => <p key={a.id}>{a.title}</p>)}</Card>
                <Card title="Certifications" i={4}>{certifications.map((c) => <p key={c.id}><b>{c.title}</b><br />{c.issuer}</p>)}</Card>
                <Card title="Languages & interests" i={5}><p>Tamil · English · Malayalam</p><p>Artificial Intelligence, Machine Learning, Software Development, Problem Solving</p></Card>
              </div>
            </motion.div>
          )}
          {act === 4 && (
            <motion.div key="a4" className="finale-act" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6 }}>
              <p className="kicker">Your journey</p>
              <div className="finale-stats">
                {[[`${st.shards}/${tokens.length}`, 'data shared'], [`${st.orbs}`, 'world orbs'], [`${st.sky}/12`, 'sky orbs'], [`LV ${lv}`, titleFor(lv)]].map(([n, l], i) => (
                  <motion.div key={l} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.2, duration: 0.7, ease }}><strong>{n}</strong><span>{l}</span></motion.div>
                ))}
              </div>
              <p className="story-line">Thank you for exploring.</p>
            </motion.div>
          )}
          {act >= 5 && (
            <motion.div key="a5" className="finale-act" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}>
              <p className="kicker">Let’s build something together</p>
              <h2 className="finale-sm">Open to internships and opportunities</h2>
              <p className="story-line">{profile.name} — {profile.role}. Reach out, or take the resume with you.</p>
              <div className="boot-actions" style={{ marginTop: 18 }}>
                <a className="btn btn-primary btn-lg" href={resumeFile} target="_blank" rel="noopener noreferrer">Download resume</a>
                <a className="btn btn-lg" href={`mailto:${links.email}`}>Email me</a>
                <a className="btn btn-lg" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
                <a className="btn btn-lg" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
                <a className="btn btn-lg" href={links.leetcode} target="_blank" rel="noopener noreferrer">LeetCode ↗</a>
              </div>
              <div className="boot-actions" style={{ marginTop: 12 }}>
                <button className="btn" onClick={keep} autoFocus>Keep exploring</button>
                <button className="btn" onClick={() => { keep(); useStore.getState().setMode('recruiter') }}>Quick profile</button>
                <button className="btn" onClick={replay}>Replay finale</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <MusicWave className="finale-wave" bars={64} width={Math.min(640, typeof window !== 'undefined' ? window.innerWidth - 32 : 600)} height={46} color="#7dd3fc" />
    </div>
  )
}
