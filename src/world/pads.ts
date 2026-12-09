import { zoneCenter } from './layout'
import { SKY_TOTAL } from '../state/xp'

/** Jump pads (launch you ~6 m up) and the bonus sky orbs floating above them. Local offsets are chosen to avoid each zone's props. */
export interface Pad { id: string; x: number; z: number; zone: number }
export interface SkyOrb { id: string; x: number; y: number; z: number; zone: number }

const LOCAL: [number, number][][] = [
  [[16, -10], [-16, -10]], // zone 0
  [[17, 3], [-17, 3]], // zone 1
  [[17, 12], [-21, 0]], // zone 2 (projects ring the centre at radius 14)
  [[17, -3], [-17, -3]], // zone 3
  [[17, -6], [-17, -6]], // zone 4
  [[0, -18], [0, 19]], // zone 5
]

export const pads: Pad[] = []
export const skyOrbs: SkyOrb[] = []

LOCAL.forEach((pair, zone) => {
  const [cx, cz] = zoneCenter(zone)
  pair.forEach(([lx, lz], k) => {
    pads.push({ id: `pad-${zone}-${k}`, x: cx + lx, z: cz + lz, zone })
    // the orb hangs a little off the launch point so you have to steer / double jump / glide to it
    skyOrbs.push({ id: `sky-${zone}-${k}`, x: cx + lx + (k ? -2.6 : 2.6), y: 7.4, z: cz + lz, zone })
  })
})

if (skyOrbs.length !== SKY_TOTAL) console.warn('SKY_TOTAL does not match the number of sky orbs', skyOrbs.length)
