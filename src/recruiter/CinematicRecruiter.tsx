import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../state/store'
import { profile } from '../data/content'
import { achievements, buildProjects, certifications, chapters, education, links, mindSteps, resumeUrl, skillGroups } from '../data/chapters'
import RecruiterScene from './RecruiterScene'
import { STATION_P0, STATION_STEP, TOTAL_VH, tl } from './timeline'
import './recruiter.css'

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? null : this.props.children } // if WebGL fails the DOM story still works
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const compute = (p: number) => ({
  ch: p < 0.24 ? 0 : p < 0.52 ? 1 : p < 0.88 ? 2 : 3,
  mind: clamp(Math.floor((p - 0.24) / 0.07), 0, 3),
  st: clamp(Math.round((p - STATION_P0) / STATION_STEP), 0, buildProjects.length - 1),
  end: p < 0.917 ? 0 : p < 0.958 ? 1 : 2,
  gap: (p >= 0.195 && p < 0.245) || (p >= 0.5 && p < 0.55) || (p >= 0.85 && p < 0.885),
})

const ease = [0.16, 1, 0.3, 1] as const
// phones: skip the blur (costly on mobile GPUs) but keep the same rise / fade motion
const lite = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const fade = lite
  ? {
      initial: { opacity: 0, y: 26 },
      animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
      exit: { opacity: 0, y: -14, transition: { duration: 0.22 } },
    }
  : {
      initial: { opacity: 0, y: 34, scale: 0.985, filter: 'blur(10px)' },
      animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.8, ease } },
      exit: { opacity: 0, y: -22, scale: 0.99, filter: 'blur(8px)', transition: { duration: 0.3, ease: [0.4, 0, 1, 1] as const } },
    }
const Tags = ({ items }: { items: string[] }) => <div className="hkc-tags">{items.map((t, i) => <span key={t} style={{ ['--i' as string]: i }}>{t}</span>)}</div>

export default function CinematicRecruiter() {
  const root = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const reduced = useStore((s) => s.reduced)
  const [v, setV] = useState(compute(0))
  const [copied, setCopied] = useState(false)
  const [card, setCard] = useState<{ n: string; title: string; k: number } | null>(null)
  const prevCh = useRef(0)

  // chapter title card — a short cinematic flash whenever the chapter changes
  useEffect(() => {
    if (prevCh.current === v.ch) return
    prevCh.current = v.ch
    if (v.ch === 0) return
    setCard({ n: chapters[v.ch].n, title: chapters[v.ch].title, k: Date.now() })
    const id = setTimeout(() => setCard(null), 1700)
    return () => clearTimeout(id)
  }, [v.ch])

  // inertial wheel scrolling: eases toward the target so the whole story glides instead of stepping
  useEffect(() => {
    const el = root.current
    if (!el || reduced || useStore.getState().touch) return
    let target = el.scrollTop
    let raf = 0
    const step = () => {
      const d = target - el.scrollTop
      if (Math.abs(d) < 0.5) { el.scrollTop = target; raf = 0; return }
      el.scrollTop += d * 0.09
      raf = requestAnimationFrame(step)
    }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return
      e.preventDefault()
      let dy = e.deltaY
      if (e.deltaMode === 1) dy *= 32
      else if (e.deltaMode === 2) dy *= el.clientHeight
      target = clamp(target + dy, 0, el.scrollHeight - el.clientHeight)
      if (!raf) raf = requestAnimationFrame(step)
    }
    const sync = () => { if (!raf) target = el.scrollTop } // keep in step with keyboard / button / anchor scrolling
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('scroll', sync, { passive: true })
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('scroll', sync); if (raf) cancelAnimationFrame(raf) }
  }, [reduced])

  const onScroll = useCallback(() => {
    const el = root.current; if (!el) return
    const max = el.scrollHeight - el.clientHeight
    const p = max > 0 ? clamp(el.scrollTop / max, 0, 1) : 0
    tl.target = p
    if (bar.current) bar.current.style.transform = `scaleX(${p})`
    const n = compute(p)
    setV((o) => (o.ch === n.ch && o.mind === n.mind && o.st === n.st && o.end === n.end && o.gap === n.gap ? o : n))
  }, [])
  const go = useCallback((p: number) => {
    const el = root.current; if (!el) return
    el.scrollTo({ top: p * (el.scrollHeight - el.clientHeight), behavior: reduced ? 'auto' : 'smooth' })
  }, [reduced])

  useEffect(() => {
    tl.p = 0; tl.target = 0; tl.intro = 0
    root.current?.focus({ preventScroll: true })
    const move = (e: PointerEvent) => { tl.mx = (e.clientX / innerWidth - 0.5) * 2; tl.my = -(e.clientY / innerHeight - 0.5) * 2 }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  const copy = () => { navigator.clipboard?.writeText(links.email).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }).catch(() => {}) }
  const proj = buildProjects[v.st]
  const step = mindSteps[v.mind]

  return (
    <div className="hkc" data-ch={v.ch}>
      <div className="hkc-canvas" aria-hidden="true">
        <Guard>
          <Canvas flat dpr={[1, useStore.getState().touch ? 1 : 1.6]} camera={{ fov: 48, near: 0.1, far: 1500, position: [0, 30, 86] }} gl={{ antialias: false, powerPreference: 'high-performance' }}>
            <RecruiterScene mindStep={v.mind} rings={step.rings} station={v.st} />
          </Canvas>
        </Guard>
      </div>
      <div className="hkc-shade" aria-hidden="true" />
      <div className="hkc-bars" aria-hidden="true"><i /><i /></div>
      <div className="hkc-progress" aria-hidden="true"><span ref={bar} /></div>
      <AnimatePresence>
        {card && (
          <motion.div key={card.k} className="hkc-card" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
            <motion.span initial={{ opacity: 0, y: 14, letterSpacing: '0.7em' }} animate={{ opacity: 1, y: 0, letterSpacing: '0.34em' }} transition={{ duration: 0.9, ease }}>CHAPTER {card.n}</motion.span>
            <motion.strong initial={lite ? { opacity: 0, y: 26 } : { opacity: 0, y: 26, filter: 'blur(12px)' }} animate={lite ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.9, delay: 0.12, ease }}>{card.title}</motion.strong>
            <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, delay: 0.1, ease }} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="hkc-scroll" ref={root} onScroll={onScroll} tabIndex={0} onKeyDown={(e) => { const i = '1234'.indexOf(e.key); if (i >= 0 && e.key.length === 1) go(chapters[i].p) }}>
        <div className="hkc-stage">
          <header className="hkc-top">
            <a className="hkc-mark" href="#top" onClick={(e) => { e.preventDefault(); go(0) }}>HK<span>.</span></a>
            <span className="hkc-toplabel">{chapters[v.ch].n} / 04 — {chapters[v.ch].label}</span>
            <div className="hkc-topbtns">
              <button className="btn hkc-btn" onClick={() => useStore.setState({ recruiterView: 'classic' })}>Classic profile</button>
              <button className="btn hkc-btn" onClick={() => useStore.getState().setMode('boot')}>↗ Universe</button>
            </div>
          </header>

          <nav className="hkc-rail" aria-label="Chapters">
            {chapters.map((c, i) => <button key={c.id} className={v.ch === i ? 'on' : ''} onClick={() => go(c.p)} aria-label={`Chapter ${c.n}: ${c.title}`} aria-current={v.ch === i}><span>{c.n}</span><em>{c.title}</em></button>)}
          </nav>

          <div className="hkc-hud" aria-live="polite">
            <AnimatePresence mode="wait">
              {!v.gap && v.ch === 0 && (
                <motion.section key="c1" className="hkc-panel hkc-hero" {...fade}>
                  <p className="hkc-kicker"><span className="hkc-dot" /> CHAPTER 01 — IDENTITY</p>
                  <h1>{profile.name.replace('.', '')}<i>.</i></h1>
                  <p className="hkc-role">{profile.role}</p>
                  <p className="hkc-lead">A software engineering student building intelligent, well-crafted software at the intersection of AI and the web.</p>
                  <p className="hkc-facts">Software Engineering Student · B.E. CSE (AI &amp; ML) · Sri Eshwar College of Engineering · {profile.location}</p>
                  <div className="hkc-cta"><a className="btn btn-primary" href={`mailto:${links.email}`}>Let’s connect ↗</a><button className="hkc-link" onClick={() => go(0.275)}>Enter the mind ↓</button></div>
                </motion.section>
              )}

              {!v.gap && v.ch === 1 && (
                <motion.section key={`c2-${v.mind}`} className="hkc-panel" {...fade}>
                  <p className="hkc-kicker">CHAPTER 02 — THE MIND · {step.kicker}</p>
                  {v.mind === 0 && (<>
                    <h2>{step.title}</h2>
                    {education.map((e) => <div className="hkc-row" key={e.id}><strong>{e.title}</strong><p>{e.lines.join(' · ')}</p></div>)}
                  </>)}
                  {v.mind === 1 && (<><h2>{skillGroups[0].title}</h2><Tags items={skillGroups[0].items} /></>)}
                  {v.mind === 2 && (<><h2>{skillGroups[1].title}</h2><Tags items={skillGroups[1].items} /><p className="hkc-lead">Work spans AI vision and full-stack software.</p></>)}
                  {v.mind === 3 && (<><h2>{skillGroups[2].title}</h2><Tags items={skillGroups[2].items} /><p className="hkc-lead">Shipping full-stack software, end to end.</p></>)}
                  <div className="hkc-dots">{mindSteps.map((s, i) => <button key={s.id} className={i === v.mind ? 'on' : ''} onClick={() => go(0.275 + i * 0.07)} aria-label={`Show ${s.kicker}`} />)}</div>
                </motion.section>
              )}

              {!v.gap && v.ch === 2 && (
                <motion.section key={`c3-${proj.id}`} className="hkc-panel hkc-project" style={{ ['--acc' as string]: proj.accent }} {...fade}>
                  <p className="hkc-kicker">CHAPTER 03 — THE BUILDER · PROJECT {String(v.st + 1).padStart(2, '0')} / {String(buildProjects.length).padStart(2, '0')}</p>
                  <h2>{proj.title}</h2>
                  <p className="hkc-sub">{proj.subtitle}{proj.status && proj.status.toLowerCase() !== proj.subtitle.toLowerCase() && <b className="hkc-status">{proj.status}</b>}</p>
                  <p className="hkc-lead">{proj.text}</p>
                  {proj.tags.length > 0 && <><h4>Technology stack</h4><Tags items={proj.tags} /></>}
                  {proj.contribution && <><h4>My contribution</h4><p className="hkc-lead">{proj.contribution}</p></>}
                  <div className="hkc-cta">
                    {proj.id !== 'p-esim' && <a className="btn" href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>}
                    <span className="hkc-note">Illustrative 3D visual</span>
                  </div>
                  <div className="hkc-dots">{buildProjects.map((b, i) => <button key={b.id} className={i === v.st ? 'on' : ''} onClick={() => go(STATION_P0 + i * STATION_STEP)} aria-label={`Show ${b.title}`} />)}</div>
                </motion.section>
              )}

              {!v.gap && v.ch === 3 && (
                <motion.section key={`c4-${v.end}`} className={`hkc-panel ${v.end === 2 ? 'hkc-end' : ''}`} {...fade}>
                  <p className="hkc-kicker">CHAPTER 04 — THE NEXT CHAPTER</p>
                  {v.end === 0 && (<>
                    <h2>Recognition &amp; practice</h2>
                    {achievements.map((a) => <div className="hkc-row" key={a.id}><strong>{a.title}</strong></div>)}
                    <div className="hkc-cta"><a className="btn" href={links.leetcode} target="_blank" rel="noopener noreferrer">LeetCode ↗</a></div>
                  </>)}
                  {v.end === 1 && (<>
                    <h2>Certifications</h2>
                    {certifications.map((c) => <div className="hkc-row" key={c.id}><strong>{c.title}</strong><p>{c.issuer}</p></div>)}
                    {resumeUrl && <div className="hkc-cta"><a className="btn btn-primary" href={resumeUrl} target="_blank" rel="noopener noreferrer">Resume ↗</a></div>}
                  </>)}
                  {v.end === 2 && (<>
                    <h2>The next chapter starts<br /><i>with a conversation.</i></h2>
                    <p className="hkc-lead">{links.email}</p>
                    <div className="hkc-cta">
                      <a className="btn btn-primary btn-lg" href={`mailto:${links.email}`}>Start a conversation ↗</a>
                      <button className="btn btn-lg" onClick={copy}>{copied ? 'Copied ✓' : 'Copy email'}</button>
                      {resumeUrl && <a className="btn btn-lg" href={resumeUrl} target="_blank" rel="noopener noreferrer">Resume ↗</a>}
                    </div>
                    <div className="hkc-socials"><a href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a href={links.leetcode} target="_blank" rel="noopener noreferrer">LeetCode ↗</a><button onClick={() => go(0)}>Back to start ↑</button></div>
                  </>)}
                </motion.section>
              )}
            </AnimatePresence>
          </div>
          {v.ch === 0 && !v.gap && <div className="hkc-hint" aria-hidden="true">SCROLL TO EXPLORE <span>↓</span></div>}
        </div>
        <div style={{ height: `${TOTAL_VH}svh` }} aria-hidden="true" />

        {/* Full content for screen readers / crawlers (the visual panels above show one step at a time) */}
        <div className="hkc-sr">
          <h1>{profile.name} — {profile.role}</h1>
          <h2>Education</h2>{education.map((e) => <p key={e.id}>{e.title}: {e.lines.join(', ')}</p>)}
          <h2>Skills</h2>{skillGroups.map((g) => <p key={g.id}>{g.title}: {g.items.join(', ')}</p>)}
          <h2>Projects</h2>{buildProjects.map((p) => <p key={p.id}>{p.title} — {p.subtitle}. {p.text} {p.tags.join(', ')}</p>)}
          <h2>Achievements and certifications</h2>{achievements.map((a) => <p key={a.id}>{a.title}</p>)}{certifications.map((c) => <p key={c.id}>{c.title} ({c.issuer})</p>)}
          <h2>Contact</h2><a href={`mailto:${links.email}`}>{links.email}</a> <a href={links.github}>GitHub</a> <a href={links.linkedin}>LinkedIn</a> <a href={links.leetcode}>LeetCode</a>
        </div>
      </div>
    </div>
  )
}
