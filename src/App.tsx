import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import Crossroads from './world/Crossroads'
import { worlds } from './world/universe'
import { zones } from './world/layout'

import { Canvas } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import { resumeFile } from './data/content'
import TransitHUD from './ui/TransitHUD'
import { useStore } from './state/store'
import { cam, player } from './state/engine'
import { Banner, Cursor, HUD, Help, Panel, Recruiter, Toast } from './ui/UI'
import { MissionCard, MissionLog, StoryIntro } from './ui/Mission'
import Finale from './ui/Finale'
import { useKeyboard, useOrbit } from './ui/Controls'

const Scene = lazy(() => import('./world/Scene'))
const CinematicRecruiter = lazy(() => import('./recruiter/CinematicRecruiter'))
if (typeof window !== 'undefined' && location.search.includes('debug')) (window as unknown as { __hk: unknown }).__hk = { player, cam, useStore }

/** Cinematic caption shown while the explorer flies between zones / worlds. */
function TravelCaption() {
  const cap = useStore((s) => s.travelCap)
  return (
    <AnimatePresence>
      {cap && (
        <motion.div key={cap.n} className="travel-cap" style={{ ['--hue' as string]: cap.hue }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} aria-live="polite">
          <span>{cap.label}</span>
          <strong>{cap.to}</strong>
          <i />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

class WorldGuard extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

function Ready() {
  useEffect(() => {
    useStore.setState({ ready: true })
    return () => useStore.setState({ ready: false })
  }, [])
  return null
}

export default function App() {
  const mode = useStore((s) => s.mode)
  const quality = useStore(s => s.quality)
  const touch = useStore(s => s.touch)
  const zone = useStore((s) => s.zone)
  const rview = useStore((s) => s.recruiterView)
  const flying = useStore((s) => s.transitOn)
  const cine = useStore((s) => s.cinematic || (s.warping && !s.transitOn))
  const paused = useStore((s) => !!s.panelId || s.logOpen) // stop rendering the 3D world behind full-screen panels
  const wrap = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const ready = useStore(s => s.ready)
  const world = useStore(s => s.world)
  useEffect(() => {
    const place = mode === 'boot' ? 'Crossroads' : mode === 'recruiter' ? 'Cinematic Portfolio' : flying ? 'In transit' : world === null ? zones[zone].name : worlds[world].name
    let phase = 0
    const paint = () => { document.title = 'Harikrishnan K. ' + ['◈','◇','✦','◇'][phase++ % 4] + ' ' + place }
    paint()
    const id = window.setInterval(paint, 2200)
    return () => window.clearInterval(id)
  }, [mode, world, zone, flying])
  function worldFailed() {
    setFailed(true)
    useStore.getState().setMode('boot')
  }
  useKeyboard()
  useOrbit(wrap)



  return (
    <div ref={wrap} className={`app ${mode === 'play' ? 'playing' : ''}`} data-zone={zone}>
      {(mode === 'play' || (mode === 'boot' && !failed)) && (
        <WorldGuard onFailure={worldFailed}>
        <Canvas flat frameloop={paused ? 'never' : 'always'} dpr={quality === 'off' ? 0.8 : [1, touch || quality === 'low' ? 1 : 1.6]} camera={{ fov: 55, near: 0.1, far: 1800, position: [0, 8, 18] }} gl={{ antialias: false, powerPreference: 'high-performance' }} aria-hidden="true">
          <Suspense fallback={null}>
            {mode === 'boot' ? <Crossroads /> : <Scene />}
            <Ready />
          </Suspense>
        </Canvas>
        </WorldGuard>
      )}
      <div className={`letterbox ${cine ? 'on' : ''}`} aria-hidden="true"><i /><i /></div>
      <div id="warp-fade" />
      {(mode === 'boot' || mode === 'play') && !failed && !ready && <div className="jumpstream" aria-hidden="true"><i/><i/><i/><i/></div>}
      {mode === 'boot' && <div className="fork-hint">
        {failed ? <><button onClick={() => setFailed(false)}>Retry 3D</button> <button onClick={() => useStore.getState().setMode('recruiter')}>Open profile</button></> :
        <span>Steer with WASD or arrow keys · Tap a road to drive there · First input starts sound<br/>← Game Portfolio · Cinematic Portfolio →</span>}
        <a href={resumeFile} target="_blank" rel="noreferrer">Résumé ↗</a>
      </div>}
      {mode === 'play' && (
        <>
          {!flying && <HUD />}
          <TravelCaption />
          <TransitHUD />
          <Banner />
          <Toast />
          <Panel />
          <Help />
          <MissionCard />
          <MissionLog />
          <StoryIntro />
          <Finale />
        </>
      )}
      {mode === 'recruiter' && rview === 'cinematic' && (
        <Suspense fallback={<div className="boot" role="status"><p className="kicker">Loading cinematic profile…</p></div>}>
          <CinematicRecruiter />
        </Suspense>
      )}
      <Recruiter />
      <Cursor />
    </div>
  )
}


