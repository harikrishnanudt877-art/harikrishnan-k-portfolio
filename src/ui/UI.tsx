import { useShallow } from 'zustand/react/shallow'
import JourneyMap from './JourneyMap'
import { openPanel, travelWorld } from '../state/actions'
import { isUnlocked, orbsIn, worlds } from '../world/universe'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../state/store'
import { closePanel, endTour, inspectNearest, startTour, tourStep, warpTo } from '../state/actions'
import { zones, tokens } from '../world/layout'
import MusicWave from './MusicWave'
import { DemoCampus, DemoDrowsy, DemoEsim, DemoHydro } from './Demos'
import { titleFor, xpInfo } from '../state/xp'
import { panels, profile, links, zoneBlurbs, skillGroups, projects, education, certifications, achievements, resumeFile } from '../data/content'
import { Archive, ModelMatch, NeuronTrainer, PairFinder, PipelinePuzzle, ThresholdTuner } from './Games'
import WasteSim from './WasteSim'
import { Compass, MuteButton, QualityButton, TouchPad, Tracker } from './Mission'

const Relay = lazy(() => import('./Relay'))
/** true on phones / small screens (and touch devices) */
const COMPACT_Q = '(max-width: 820px), (pointer: coarse)'
function useCompact() {
  const [c, setC] = useState(() => typeof window !== 'undefined' && window.matchMedia(COMPACT_Q).matches)
  useEffect(() => {
    const m = window.matchMedia(COMPACT_Q)
    const f = () => setC(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return c
}

/** Level badge + XP bar. */
function XpPill() {
  const xp = useStore((s) => s.xp)
  const { level, into, need } = xpInfo(xp)
  return (
    <span className="xp-pill" title={`${titleFor(level)} · ${into}/${need} XP to level ${level + 1}`} aria-label={`Level ${level}, ${titleFor(level)}`}>
      <b>LV {level}</b>
      <i><u style={{ width: `${Math.min(100, (into / need) * 100)}%` }} /></i>
    </span>
  )
}

/** Phone HUD: one slim bar (zone · shards · menu); everything else lives in a tidy dropdown. */
function RideButton() {
  const riding = useStore(s => s.driving)
  const disabled = useStore(s => s.cinematic || s.warping)
  return <button className="chip" disabled={disabled} aria-pressed={riding}
    onClick={() => useStore.setState({driving: !riding})}>{riding ? 'Dismount' : 'Drive skimmer'}</button>
}
function MobileTop() {
  const { zone, collected, warping, world, orbs } = useStore(useShallow((s) => ({ zone: s.zone, collected: s.collected, warping: s.warping, world: s.world, orbs: s.orbs })))
  const [open, setOpen] = useState(false)
  const z = zones[zone]
  const run = (fn: () => void) => () => { setOpen(false); fn() }
  return (
    <div className="mhud" data-nodrag>
      <div className="mhud-bar">
        <div className="hud-zone" aria-live="polite">
          <span className="kicker">{world === null ? `Zone ${zone + 1} / 6` : `World ${world + 1} / ${worlds.length} · orbs ${orbsIn(orbs, world)}/6`}</span>
          <strong>{world === null ? z.name : worlds[world].name}</strong>
        </div>
        <span className="hud-tokens" aria-label={`${collected.length} of ${tokens.length} tokens collected`}>◆ {collected.length}/{tokens.length}</span>
        <XpPill />
        <button className={`chip mhud-menu ${open ? 'chip-on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? '✕' : '☰'}</button>
      </div>
      {open && (
        <div className="mhud-sheet">
          <MusicWave width={220} height={30} bars={40} />
          <p className="kicker">Zones</p>
          <div className="mhud-grid">
            {zones.map((q, i) => (
              <button key={q.id} className={`chip ${i === zone && world === null ? 'chip-on' : ''}`} onClick={run(() => warpTo(i))} disabled={warping}>{i + 1} · {q.name}</button>
            ))}
          </div>
          <p className="kicker">Worlds</p>
          <div className="mhud-grid">
            {worlds.map((w, i) => {
              const unlocked = isUnlocked(i, orbs, collected.length)
              return (
                <button key={w.id} className={`chip ${world === i ? 'chip-on' : ''} ${unlocked ? '' : 'chip-lock'}`} onClick={run(() => travelWorld(i))} disabled={warping} style={unlocked ? { borderColor: w.color } : undefined}>
                  {unlocked ? '◈' : '🔒'} {w.name}
                </button>
              )
            })}
          </div>
          <p className="kicker">Menu</p>
          <div className="mhud-grid mhud-grid3">
            <button className="chip" onClick={run(() => useStore.setState({ logOpen: true }))}>Log</button>
            <MusicWave />
          <MuteButton />
            <QualityButton />
            <button className="chip" onClick={run(startTour)}>Tour</button>
            <button className="chip" onClick={run(() => useStore.setState({ helpOpen: true }))}>Help</button>
            <button className="chip" onClick={run(()=>openPanel('map'))}>Journey map</button>
          <RideButton />
            <button className="chip" onClick={run(portfolioIndex)}>Portfolio</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** One-time on-screen controls guide for touch players. */
function TouchHint() {
  const cinematic = useStore((s) => s.cinematic)
  const [show, setShow] = useState(true)
  useEffect(() => {
    if (cinematic) return
    const id = window.setTimeout(() => setShow(false), 9000)
    return () => window.clearTimeout(id)
  }, [cinematic])
  if (!show || cinematic) return null
  return (
    <div className="touch-hint" data-nodrag role="note" onClick={() => setShow(false)}>
      <p className="kicker">Touch controls</p>
      <ul>
        <li><b>◐</b> Left stick — move</li>
        <li><b>☝</b> Drag anywhere — look around</li>
        <li><b>⇧</b> Jump · tap again in the air to double jump</li>
        <li><b>≋</b> Hold Jump while falling to glide</li>
        <li><b>»</b> Dash button for a speed burst</li>
        <li><b>◆</b> Gold pads launch you — grab the sky orbs</li>
        <li><b>◈</b> Inspect button appears near objects</li>
      </ul>
      <small>Tap to dismiss</small>
    </div>
  )
}

export function HUD() {
  const { zone, collected, nearId, touch: touchStore, tour, warping, world, orbs } = useStore(useShallow((s) => ({ zone: s.zone, collected: s.collected, nearId: s.nearId, touch: s.touch, tour: s.tour, warping: s.warping, world: s.world, orbs: s.orbs })))
  const compact = useCompact()
  const touch = touchStore || (compact && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  const z = zones[zone]
  return (
    <>
      {compact && <MobileTop />}
      <div className="hud-top" data-nodrag style={compact ? { display: 'none' } : undefined}>
        <div className="hud-zone" aria-live="polite">
          <span className="kicker">{world === null ? `Zone ${zone + 1} / 6` : `World ${world + 1} / ${worlds.length} · orbs ${orbsIn(orbs, world)}/6`}</span>
          <strong>{world === null ? z.name : worlds[world].name}</strong>
        </div>
        <nav className="hud-nav" aria-label="Quick navigation">
          {zones.map((q, i) => (
            <button key={q.id} className={`chip ${i === zone ? 'chip-on' : ''}`} onClick={() => warpTo(i)} disabled={warping} title={`${q.name} (key ${i + 1})`} aria-label={`Warp to ${q.name}`} aria-current={i === zone}>
              {i + 1}
            </button>
          ))}
        </nav>
        <nav className="hud-nav" aria-label="Worlds">
          {worlds.map((w, i) => {
            const open = isUnlocked(i, orbs, collected.length)
            return (
              <button key={w.id} className={`chip ${world === i ? 'chip-on' : ''} ${open ? '' : 'chip-lock'}`} onClick={() => travelWorld(i)} disabled={warping} title={open ? w.name : `${w.name} (locked)`} aria-label={`Travel to ${w.name}`} style={open ? { borderColor: w.color } : undefined}>
                {open ? '◈' : '🔒'}{i + 1}
              </button>
            )
          })}
        </nav>
        <div className="hud-right">
          <span className="hud-tokens" title="Collectible tokens" aria-label={`${collected.length} of ${tokens.length} tokens collected`}>
            ◆ {collected.length}/{tokens.length}
          </span>
          <XpPill />
          <button className="chip" onClick={() => useStore.setState({ logOpen: true })} title="Mission log (J)">Log</button>
          <MuteButton />
          <QualityButton />
          <button className="chip" onClick={startTour}>Tour</button>
          <button className="chip" onClick={() => useStore.setState({ helpOpen: true })} aria-label="Help">?</button>
          <button className="chip" onClick={()=>openPanel('map')}>Journey map</button>
          <RideButton />
          <button className="chip" onClick={portfolioIndex}>Portfolio</button>
        </div>
      </div>
      {!(compact && tour !== null) && <Tracker />}
      {!(compact && tour !== null) && <Compass />}
      {nearId && !touch && (
        <div className="prompt" data-nodrag>
          <kbd>E</kbd> Inspect · {panels[nearId]?.title}
        </div>
      )}
      {touch && (
        <>
          <TouchPad />
          <TouchHint />
          {nearId && (
            <button data-nodrag className="btn btn-primary touch-act" onClick={inspectNearest}>
              Inspect
            </button>
          )}
        </>
      )}
      {tour !== null && (
        <div className="tour" data-nodrag role="region" aria-label="Guided tour">
          <p className="kicker">Guided tour · {tour + 1} / 6</p>
          <strong>{zones[tour].name}</strong>
          <p>{zoneBlurbs[tour]}</p>
          <div className="tour-actions">
            <button className="btn" onClick={() => tourStep(-1)} disabled={tour === 0 || warping}>Back</button>
            <button className="btn btn-primary" onClick={() => tourStep(1)} disabled={warping}>{tour === 5 ? 'Finish' : 'Next zone'}</button>
            <button className="btn" onClick={endTour}>Exit</button>
          </div>
        </div>
      )}
    </>
  )
}

export function Banner() {
  const banner = useStore((s) => s.banner)
  return (
    <div className="banner-wrap" aria-hidden="true">
      <AnimatePresence mode="wait">
        {banner && (
          <motion.div key={banner.n} initial={{ opacity: 0, y: 14, letterSpacing: '0.5em' }} animate={{ opacity: [0, 1, 1, 0], y: 0, letterSpacing: '0.18em' }} transition={{ duration: 3, times: [0, 0.2, 0.75, 1] }} className="banner">
            <span className="kicker">{`Zone ${banner.zone + 1}`}</span>
            <h2>{zones[banner.zone].name}</h2>
            <p>{zoneBlurbs[banner.zone]}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Toast() {
  const toast = useStore((s) => s.toast)
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} className={`toast toast-${toast.kind}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
            {toast.title && <strong className="toast-title">{toast.title}</strong>}
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const directory: typeof panels[string] = {
  id: 'portfolio', kicker: profile.name, title: 'Portfolio', lines: [],
  links: [{ label: 'Resume', href: resumeFile }]
}
const portfolioIndex = () => useStore.setState({ panelId: 'portfolio' })
const portfolioSections = Array.from(new Set(Object.values(panels).map(p => p.kicker.split(' · ')[0])))
export function Panel() {
  const id = useStore((s) => s.panelId)
  const touch = useStore(s => s.touch)
  const guide: typeof directory = { id: 'guide', title: 'Your first expedition', kicker: 'Flight manual', lines: [
    touch ? 'Move with the left stick. Drag to look around and tap Jump to cross obstacles.' : 'Move with WASD or the arrow keys. Drag to look around, press Space to jump, and hold Shift to run.',
    touch ? 'Approach a glowing object and tap Inspect. Open Portfolio in the menu to try any project.' : 'Approach a glowing object and press E. Open Portfolio in the HUD to try any project.',
    'Select Drive skimmer to cover longer routes with the same movement controls. Ease off early on wet ground. Approach a flying courier for a project or challenge.',
    'Visit the Innovation Lab for project simulations, or head to Achievement Arena to launch an energy cell into its receiver.'
  ] }
  const p = id === 'guide' ? guide : id === 'portfolio' ? directory : id ? panels[id] : null
  const ref = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!id) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.preventDefault(); closePanel(); return }
      if (e.key !== 'Tab' || !ref.current) return
      const f = ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input')
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', key)
    setCopied(false)
    return () => { window.removeEventListener('keydown', key); prev?.focus?.() }
  }, [id])

  return (
    <AnimatePresence>
      {p && (
        <motion.div className={id === 'guide' ? "panel-backdrop first-guide" : "panel-backdrop"} data-nodrag initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closePanel}>
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="panel-title"
            className={`panel ${p.game === 'waste' || p.game?.startsWith('demo') ? 'panel-wide' : ''}`}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="panel-x" onClick={closePanel} aria-label="Close (Esc)">✕</button>
            <p className="kicker">{p.kicker}</p>
            <h2 id="panel-title">{p.title}</h2>
            {id === 'portfolio' ? <>
              <div className="portfolio-index">{portfolioSections.map(section => <section key={section}>
                <h3>{section}</h3>
                {Object.values(panels).filter(item => item.kicker.split(' · ')[0] === section).map(item =>
                  <button key={item.id} onClick={() => useStore.setState({ panelId: item.id })}>{item.title}</button>)}
              </section>)}</div>
              <button className="btn" onClick={() => useStore.getState().setMode('recruiter')}>Cinematic profile ↗</button>
            </> : id !== 'guide' && <button className="portfolio-return" onClick={portfolioIndex}>← Portfolio index</button>}
            {p.status && <span className="pill">{p.status}</span>}
            {id === 'map' && <JourneyMap/>}
            {p.lines.map((l, i) => <p key={i} className="panel-line">{l}</p>)}
            {p.tags && p.tags.length > 0 && (
              <>
                <p className="kicker tags-label">{p.tagsLabel}</p>
                <ul className="tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
              </>
            )}
            {id === 'guide' && <button className="btn btn-primary" onClick={closePanel}>Start exploring</button>}
            {id?.startsWith('p-') && <h3>Try the project simulation</h3>}
            {p.game === 'relay' && <Suspense fallback={<p role="status">Loading physics…</p>}><Relay /></Suspense>}
            {p.game === 'match' && <ModelMatch />}
            {p.game === 'tuner' && <ThresholdTuner />}
            {p.game === 'archive' && <Archive />}
            {p.game === 'waste' && <WasteSim />}
            {p.game === 'neuron' && <NeuronTrainer />}
            {p.game === 'pipeline' && <PipelinePuzzle />}
            {p.game === 'pairs' && <PairFinder />}
            {p.game === 'demoDrowsy' && <DemoDrowsy />}
            {p.game === 'demoCampus' && <DemoCampus />}
            {p.game === 'demoEsim' && <DemoEsim />}
            {p.game === 'demoHydro' && <DemoHydro />}
            <div className="panel-actions">
              {p.links?.map((l) => (
                <a key={l.href} className="btn btn-primary" href={l.href} target={l.href.startsWith('mailto') ? undefined : '_blank'} rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
              {p.copy && (
                <button className="btn" onClick={() => { navigator.clipboard?.writeText(p.copy!.value).then(() => setCopied(true)).catch(() => {}) }}>
                  {copied ? 'Copied ✓' : p.copy.label}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Help() {
  const open = useStore((s) => s.helpOpen)
  if (!open) return null
  const touchUi = useStore.getState().touch || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.matchMedia(COMPACT_Q).matches)
  const rows: [string, string][] = touchUi ? [
    ['Left stick', 'Move'], ['Run (hold)', 'Sprint'], ['Jump', 'Tap again in the air = double jump, hold to glide'], ['Dash', 'Speed burst'], ['Gold pads', 'Launch skyward — collect the sky orbs'], ['Drag anywhere', 'Look around'], ['Inspect', 'Open the object you are near'],
    ['☰ Menu', 'Zones, worlds, log, sound, tour'], ['Portal rings', 'Walk into one to fly to the next zone'],
  ] : [
    ['W A S D / Arrows', 'Move'], ['Shift', 'Run'], ['Space', 'Jump (press again in the air for a double jump)'], ['Hold Space (falling)', 'Glide'], ['Q / F', 'Dash'], ['Gold pads', 'Launch skyward — collect the sky orbs'], ['J', 'Mission log'], ['M', 'Mute'], ['Drag / wheel', 'Orbit and zoom camera'], ['E / Enter / click', 'Inspect object'],
    ['1 – 6', 'Warp to a zone'], ['Portal rings', 'Step on one to warp to the next zone'], ['Esc', 'Close panel'], ['H', 'Toggle this help'],
  ]
  return (
    <div className="panel-backdrop" data-nodrag onClick={() => useStore.setState({ helpOpen: false })}>
      <div className="panel" role="dialog" aria-modal="true" aria-label="Controls" onClick={(e) => e.stopPropagation()}>
        <button className="panel-x" onClick={() => useStore.setState({ helpOpen: false })} aria-label="Close">✕</button>
        <p className="kicker">Controls</p>
        <h2>How to explore</h2>
        <table className="help">
          <tbody>{rows.map(([k, v]) => <tr key={k}><th><kbd>{k}</kbd></th><td>{v}</td></tr>)}</tbody>
        </table>
        <p className="panel-line">Glowing data shards are hidden in every zone. Each reveals one fact.</p>
      </div>
    </div>
  )
}

export function Cursor() {
  const zone = useStore((s) => s.zone)
  const hover = useStore((s) => s.hoverId)
  const mode = useStore((s) => s.mode)
  const touch = useStore((s) => s.touch)
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (touch) return
    const m = (e: PointerEvent) => { if (el.current) {
      el.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
      el.current.dataset.action = (e.target as Element)?.closest('button,a,select') ? 'select' : e.buttons ? 'drag' : useStore.getState().transitOn ? 'aim' : 'look'
    } }
    window.addEventListener('pointermove', m)
    return () => window.removeEventListener('pointermove', m)
  }, [touch])
  if (touch || mode !== 'play') return null
  return (
    <div ref={el} className={`cursor cursor-z${zone} ${hover ? 'cursor-hot' : ''}`} aria-hidden="true">
      <i />
    </div>
  )
}

export function Recruiter() {
  const mode = useStore((s) => s.mode)
  const view = useStore((s) => s.recruiterView)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [activeChapter, setActiveChapter] = useState('profile-top')
  useEffect(() => {
    const root = document.querySelector('.cinematic-profile')
    if (!root) return
    const update = () => {
      const max = root.scrollHeight - root.clientHeight
      setScrollProgress(max > 0 ? root.scrollTop / max : 0)
    }
    root.addEventListener('scroll', update, { passive: true })
    update()
    const sections = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter]'))
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible) setActiveChapter((visible.target as HTMLElement).id)
    }, { root, threshold: [0.2, 0.45, 0.7] })
    sections.forEach(section => observer.observe(section))
    return () => { root.removeEventListener('scroll', update); observer.disconnect() }
  }, [mode, view])
  if (mode !== 'recruiter' || view !== 'classic') return null
  return (
    <main className="recruiter cinematic-profile" tabIndex={-1}>
      <div className="profile-progress" aria-hidden="true"><span style={{ transform: `scaleX(${scrollProgress})` }} /></div>
      <nav className="profile-chapter-rail" aria-label="Profile chapters">
        {[['profile-top','01'],['profile-about','02'],['profile-skills','03'],['profile-projects','04'],['profile-credentials','05'],['profile-contact','06']].map(([id,label]) =>
          <a key={id} href={`#${id}`} className={activeChapter === id ? 'active' : ''} aria-label={`Go to chapter ${label}`}><span>{label}</span></a>
        )}
      </nav>
      <div className="profile-noise" aria-hidden="true" />
      <div className="profile-ambient ambient-one" aria-hidden="true" />
      <div className="profile-ambient ambient-two" aria-hidden="true" />
      <nav className="profile-nav">
        <a className="profile-mark" href="#profile-top">HK<span>.</span></a>
        <span className="profile-nav-label">PERSONAL PROFILE / 2026</span>
        <span style={{ display: 'flex', gap: 8 }}><button className="btn profile-back" onClick={() => useStore.setState({ recruiterView: 'cinematic' })}>✦ Cinematic 3D</button><button className="btn profile-back" onClick={() => useStore.getState().setMode(useStore.getState().profileReturn)}>↗ Return to universe</button></span>
      </nav>

      <section className="profile-hero profile-chapter" id="profile-top" data-chapter>
        <div className="profile-hero-copy">
          <p className="kicker"><span className="live-dot" /> AVAILABLE FOR COLLABORATION · COIMBATORE, INDIA</p>
          <p className="profile-index">01 — THE CREATOR</p>
          <h1>Harikrishnan<span className="hero-period">.</span><br /><em>K.</em></h1>
          <p className="profile-role">{profile.role}</p>
          <p className="profile-intro">Building intelligent experiences at the intersection of AI, software and emerging technology. Curious by nature. Builder by choice.</p>
          <div className="profile-cta">
            <a className="btn btn-primary" href={`mailto:${links.email}`}>Let’s connect ↗</a>
            <a className="profile-text-link" href={links.github} target="_blank" rel="noopener noreferrer">Explore my GitHub ↗</a>
          </div>
        </div>
        <div className="profile-orbit" aria-label="HK monogram graphic">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core">HK<span>.</span></div>
          <span className="orbit-tag orbit-tag-top">AI / ML</span><span className="orbit-tag orbit-tag-bottom">CREATIVE ENGINEER</span>
          <span className="orbit-cross cross-a">＋</span><span className="orbit-cross cross-b">＋</span>
        </div>
        <div className="profile-scroll">SCROLL TO EXPLORE <span>↓</span></div>
      </section>

      <section className="profile-stats">
        <div><strong>100<span>+</span></strong><small>LEETCODE PROBLEMS</small></div>
        <div><strong>02</strong><small>PRIZE · CREATATHON</small></div>
        <div><strong>AI<span>×</span>WEB</strong><small>CORE INTERESTS</small></div>
        <div><strong>2025<span>—</span>29</strong><small>BE CSE · AI & ML</small></div>
      </section>

      <section className="profile-manifesto" aria-label="Professional focus">
        <span className="manifesto-orbit" aria-hidden="true" />
        <p className="kicker">A SIMPLE PRINCIPLE / A BIG AMBITION</p>
        <h2>Curiosity is the<br /><em>starting point.</em></h2>
        <p className="manifesto-copy">I explore. I experiment. I build. I turn ideas into working technology.</p>
        <div className="manifesto-line"><span>AI & INTELLIGENCE</span><i /><span>ENGINEERING & EXECUTION</span><i /><span>DESIGN & EXPERIENCE</span></div>
      </section>

      <section className="profile-section profile-about profile-chapter" id="profile-about" data-chapter>
        <div className="profile-section-head"><span>02 / ABOUT</span><span>THE MINDSET</span></div>
        <div className="profile-two-col">
          <h2>Ideas become<br /><em>experiences.</em></h2>
          <div><p>I’m a software engineering student pursuing B.E. Computer Science (AI & ML) at Sri Eshwar College of Engineering. I enjoy turning complex problems into practical, thoughtfully designed solutions.</p><p>From computer vision to full-stack applications, I’m driven by experimentation, continuous learning and building things that make a difference.</p></div>
        </div>
      </section>

      <section id="profile-skills" className="profile-section" data-chapter>
        <div className="profile-section-head"><span>03 / CAPABILITIES</span><span>TOOLS OF THE TRADE</span></div>
        <h2 className="profile-section-title">What I <em>work with.</em></h2>
        <div className="profile-skill-grid">
          {skillGroups.map((g, i) => <motion.article className="profile-skill-card" key={g.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ delay: i * .08 }}>
            <span className="skill-number">0{i + 1}</span><h3>{g.title}</h3><div className="profile-tags">{g.items.map(item => <span key={item}>{item}</span>)}</div>
          </motion.article>)}
        </div>
      </section>

      <section id="profile-projects" className="profile-section" data-chapter>
        <div className="profile-section-head"><span>04 / SELECTED WORK</span><span>BUILT WITH PURPOSE</span></div>
        <h2 className="profile-section-title">Things I’m <em>building.</em></h2>
        <div className="profile-project-grid">
          {projects.map((p, i) => <motion.article className="profile-project" key={p.id} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ delay: (i % 2) * .1 }}>
            <div className="project-topline"><span>PROJECT / 0{i + 1}</span>{p.status && <span className="project-status">{p.status}</span>}</div>
            <h3>{p.title}</h3><p className="project-subtitle">{p.subtitle}</p><p className="project-description">{p.text}</p>
            <div className="profile-tags">{p.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
          </motion.article>)}
        </div>
      </section>

      <section className="profile-section profile-credentials profile-chapter" id="profile-credentials" data-chapter>
        <div className="profile-section-head"><span>05 / THE FOUNDATION</span><span>LEARNING & RECOGNITION</span></div>
        <div className="profile-two-col">
          <div><h2>Always in<br /><em>progress.</em></h2><h3 className="profile-mini-heading">EDUCATION</h3>{education.map(e => <article className="profile-list-item" key={e.id}><strong>{e.title}</strong><p>{e.lines.join(' · ')}</p></article>)}</div>
          <div><h3 className="profile-mini-heading">ACHIEVEMENTS</h3>{achievements.map(a => <article className="profile-list-item" key={a.id}><strong>{a.title}</strong></article>)}<h3 className="profile-mini-heading profile-cert-heading">CERTIFICATIONS</h3>{certifications.map(c => <article className="profile-list-item" key={c.id}><strong>{c.title}</strong><p>{c.issuer}</p></article>)}</div>
        </div>
      </section>

      <footer className="profile-footer profile-chapter" id="profile-contact" data-chapter>
        <p className="kicker">HAVE AN IDEA? LET’S BUILD IT.</p><h2>Make something<br /><em>meaningful.</em></h2>
        <a className="btn btn-primary" href={`mailto:${links.email}`}>Start a conversation ↗</a>
        <div className="profile-socials"><a href={links.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a href={links.leetcode} target="_blank" rel="noopener noreferrer">LeetCode ↗</a><a href={resumeFile} target="_blank" rel="noopener noreferrer">Resume ↗</a></div>
        <small>© 2026 HARIKRISHNAN K. · DESIGNED TO EXPLORE.</small>
      </footer>
    </main>
  )
}
