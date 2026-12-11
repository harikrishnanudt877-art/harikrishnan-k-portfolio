import { PerformanceMonitor } from '@react-three/drei'
import Effects from './Effects'
import MotorPool from './MotorPool'
import Player from './Player'
import Arrival from './Arrival'
import { Weather, Courier } from './LiveWorld'
import Sky from './Sky'
import TravelFX from './TravelFX'
import MoveFX from './MoveFX'
import TransitScene from './TransitScene'
import World from './World'
import { useStore } from '../state/store'

export default function Scene() {
  const flying = useStore((s) => s.transitOn)
  const exploring = useStore(s => s.mode === 'play' && !s.cinematic && !s.warping && !s.transitOn)
  const locked = typeof location !== 'undefined' && location.search.includes('fx=')
  return (
    <>
      <Weather />
      <Sky />
      {exploring && <><Courier /><MotorPool /></>}
      {!flying && <World />}
      <Player />
      <Arrival />
      <TransitScene />
      <TravelFX />
      <MoveFX />
      <Effects />
      {/* auto-degrade on sustained low FPS (disabled when ?fx= is set) */}
      {!locked && <PerformanceMonitor ms={600} iterations={8} threshold={0.7} bounds={() => [48, 90]} onDecline={() => useStore.getState().degradeQuality()} />}
    </>
  )
}

