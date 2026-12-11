import { worlds } from './universe'

/** The Demo Theatre: five holo-screens on the south side of the Innovation world, one per project. */
export const DEMO_WORLD = 2

export interface DemoSpot { id: string; label: string; sign: string; x: number; z: number; lx: number; lz: number; rot: number; r: number }

const DEFS: { id: string; label: string; sign: string }[] = [
  { id: 'demo-drowsy', label: 'Drowsiness Detector', sign: 'DROWSY' },
  { id: 'demo-waste', label: 'Smart Waste Sorter', sign: 'WASTE AI' },
  { id: 'demo-campus', label: 'Campus Reservation', sign: 'CAMPUS' },
  { id: 'demo-esim', label: 'eSIM Activation', sign: 'eSIM' },
  { id: 'demo-hydro', label: 'Hydroponics Monitor', sign: 'HYDRO' },
]

const w = worlds[DEMO_WORLD]
export const demoSpots: DemoSpot[] = DEFS.map((d, i) => {
  const a = Math.PI / 2 + (i - 2) * 0.5 // an arc on the spawn (south) side
  const lx = Math.cos(a) * 24
  const lz = Math.sin(a) * 24
  return { ...d, lx, lz, x: w.cx + lx, z: w.cz + lz, rot: Math.atan2(Math.cos(a), Math.sin(a)), r: 5 }
})
