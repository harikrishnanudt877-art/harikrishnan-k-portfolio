import { Suspense, lazy, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import TransitHUD from './ui/TransitHUD'
import { useStore } from './state/store'
import { cam, player } from './state/engine'
import { Banner, Boot, Cursor, HUD, Help, Panel, Recruiter, Toast } from './ui/UI'
import { Ending, MissionCard, MissionLog, StoryIntro } from './ui/Mission'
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

function Ready() {
  useEffect(() => {
    const t = setTimeout(() => useStore.setState({ ready: true }), 300)
    return () => clearTimeout(t)
  }, [])
  return null
}

export default function App() {
  const mode = useStore((s) => s.mode)
  const zone = useStore((s) => s.zone)
  const rview = useStore((s) => s.recruiterView)
  const flying = useStore((s) => s.transitOn)
  const cine = useStore((s) => s.mode === 'boot' || s.cinematic || (s.warping && !s.transitOn))
  const paused = useStore((s) => !!s.panelId || s.logOpen) // stop rendering the 3D world behind full-screen panels
  const wrap = useRef<HTMLDivElement>(null)
  useKeyboard()
  useOrbit(wrap)

  useEffect(() => {
    cam.dist = cam.base
    let raf = 0
    const tick = () => { cam.dist += (cam.base - cam.dist) * 0.1; raf = requestAnimationFrame(tick) }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div ref={wrap} className={`app ${mode === 'play' ? 'playing' : ''}`} data-zone={zone}>
      {mode !== 'recruiter' && (
        <Canvas flat frameloop={paused ? 'never' : 'always'} dpr={[1, useStore.getState().touch ? 1 : 1.6]} camera={{ fov: 55, near: 0.1, far: 1800, position: [0, 8, 18] }} gl={{ antialias: false, powerPreference: 'high-performance' }} aria-hidden="true">
          <Suspense fallback={null}>
            <Scene />
            <Ready />
          </Suspense>
        </Canvas>
      )}
      <div className={`letterbox ${cine ? 'on' : ''}`} aria-hidden="true"><i /><i /></div>
      <div id="warp-fade" />
      <Boot />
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
          <Ending />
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
