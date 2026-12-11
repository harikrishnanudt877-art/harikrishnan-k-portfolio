import { tokenFacts, type TokenData } from '../data/content'
import { walkableWorld, worldColliders } from './universe'

export const R = 105
export const ZONE_R = 26
export const PATH_HALF = 4
export const HUB_R = 22
export const SPAWN: [number, number] = [0, 6.5]

export interface ZoneDef { id: string; name: string; sub: string; color: string; fog: string }

export const zones: ZoneDef[] = [
  { id: 'core', name: 'AI Core', sub: 'Identity', color: '#22d3ee', fog: '#04101f' },
  { id: 'city', name: 'Neural City', sub: 'Skills', color: '#38bdf8', fog: '#040d22' },
  { id: 'lab', name: 'Innovation Lab', sub: 'Projects', color: '#60a5fa', fog: '#050c24' },
  { id: 'academy', name: 'Knowledge Academy', sub: 'Education', color: '#a5f3fc', fog: '#061220' },
  { id: 'arena', name: 'Achievement Arena', sub: 'Awards', color: '#7dd3fc', fog: '#050d1c' },
  { id: 'portal', name: 'Connection Portal', sub: 'Contact', color: '#2dd4bf', fog: '#041216' },
]

export const zoneCenter = (i: number): [number, number] => {
  const a = (((i % 6) + 6) % 6) * (Math.PI / 3)
  return [R * Math.cos(a), R * Math.sin(a)]
}

export const dirTo = (i: number, j: number): [number, number] => {
  const [ax, az] = zoneCenter(i)
  const [bx, bz] = zoneCenter(j)
  const dx = bx - ax
  const dz = bz - az
  const l = Math.hypot(dx, dz)
  return [dx / l, dz / l]
}

export interface Item { id: string; zone: number; x: number; z: number; r: number; solid: number; label: string }

const podAngle = (k: number) => ((72 * k) * Math.PI) / 180
const pod = (k: number): [number, number] => [14 * Math.cos(podAngle(k)), 14 * Math.sin(podAngle(k))]

// Local coordinates (relative to the zone centre)
interface LocalItem { id: string; zone: number; lx: number; lz: number; r: number; solid: number; label: string }
const local: LocalItem[] = [
  { id: 'core', zone: 0, lx: 0, lz: 0, r: 7, solid: 3.4, label: 'Intelligence Core' },
  { id: 'brief', zone: 0, lx: -10, lz: 8, r: 5, solid: 1.1, label: 'Mission Brief' },
  { id: 'map', zone: 0, lx: 10, lz: 8, r: 5, solid: 1.1, label: 'Journey Map' },
  { id: 't-lang', zone: 1, lx: -10, lz: -8, r: 6, solid: 2.2, label: 'Languages' },
  { id: 't-ml', zone: 1, lx: 10, lz: -8, r: 6, solid: 2.2, label: 'ML & Vision' },
  { id: 't-web', zone: 1, lx: -10, lz: 10, r: 6, solid: 2.2, label: 'Web & Data' },
  { id: 'match', zone: 1, lx: 0, lz: 17, r: 5, solid: 1.2, label: 'Model Match · mini-game' },
  { id: 'neuron', zone: 1, lx: -7, lz: -15, r: 5, solid: 1.2, label: 'Neuron Trainer · puzzle' },
  { id: 'tuner', zone: 2, lx: 0, lz: 0, r: 6, solid: 2.4, label: 'Threshold Tuner · demo' },
  { id: 'p-waste', zone: 2, lx: pod(0)[0], lz: pod(0)[1], r: 5.5, solid: 1.6, label: 'Smart Waste Management' },
  { id: 'p-drowsy', zone: 2, lx: pod(1)[0], lz: pod(1)[1], r: 5.5, solid: 1.6, label: 'Driver Drowsiness Detection' },
  { id: 'p-campus', zone: 2, lx: pod(2)[0], lz: pod(2)[1], r: 5.5, solid: 1.6, label: 'Faculty Resource Reservation' },
  { id: 'p-esim', zone: 2, lx: pod(3)[0], lz: pod(3)[1], r: 5.5, solid: 1.6, label: 'eSIM · in development' },
  { id: 'p-hydro', zone: 2, lx: pod(4)[0], lz: pod(4)[1], r: 5.5, solid: 1.6, label: 'Vertical Hydroponics' },
  { id: 'edu-degree', zone: 3, lx: -9, lz: -4, r: 5, solid: 1.4, label: 'B.E. CSE (AI & ML)' },
  { id: 'edu-12', zone: 3, lx: 9, lz: -4, r: 5, solid: 1.4, label: '12th · 93%' },
  { id: 'cert-dsa', zone: 3, lx: -9, lz: 9, r: 5, solid: 1.4, label: 'DSA Using C & C++' },
  { id: 'cert-forage', zone: 3, lx: 9, lz: 9, r: 5, solid: 1.4, label: 'Software Eng. Simulation' },
  { id: 'pipeline', zone: 3, lx: 0, lz: 17, r: 5, solid: 1.2, label: 'ML Pipeline · puzzle' },
  { id: 'creatathon', zone: 4, lx: 0, lz: 0, r: 6, solid: 2.4, label: 'Creatathon 2025 · 2nd Prize' },
  { id: 'leetcode', zone: 4, lx: -10, lz: 9, r: 5, solid: 1.4, label: 'LeetCode' },
  { id: 'archive', zone: 4, lx: 10, lz: 9, r: 5, solid: 1.4, label: 'Shard Archive' },
  { id: 'relay', zone: 4, lx: 8, lz: -10, r: 5, solid: 1.1, label: 'Power the relay' },
  { id: 'pairs', zone: 4, lx: 0, lz: 17, r: 5, solid: 1.2, label: 'Pair Finder · puzzle' },
  { id: 'gh', zone: 5, lx: -9, lz: -6, r: 5, solid: 1.1, label: 'GitHub' },
  { id: 'li', zone: 5, lx: 9, lz: -6, r: 5, solid: 1.1, label: 'LinkedIn' },
  { id: 'lc', zone: 5, lx: -9, lz: 9, r: 5, solid: 1.1, label: 'LeetCode' },
  { id: 'mail', zone: 5, lx: 9, lz: 9, r: 5, solid: 1.1, label: 'Email' },
]

export const items: Item[] = local.map((l) => {
  const [cx, cz] = zoneCenter(l.zone)
  return { id: l.id, zone: l.zone, x: cx + l.lx, z: cz + l.lz, r: l.r, solid: l.solid, label: l.label }
})
export const itemById = new Map(items.map((i) => [i.id, i]))

// Decorative solids (centrepieces that are not interactables)
const decorLocal = [
  { zone: 3, lx: 0, lz: 0, r: 2.6, h: 0.5 },
  { zone: 5, lx: 0, lz: 0, r: 3.4, h: 0.6 },
]
// Collider heights: towers block, pedestals can be hopped onto (parkour).
const heightOf = (id: string) => (id.startsWith('t-') ? 6 : id === 'core' ? 0.6 : id.startsWith('p-') || id === 'tuner' ? 1 : 0.9)
export const colliders = [
  { x: 0, z: 0, r: 4.8, zone: -1, h: 0.9 },
  ...items.filter((i) => i.solid > 0).map((i) => ({ x: i.x, z: i.z, r: i.solid, zone: i.zone, h: heightOf(i.id) })),
  ...decorLocal.map((d) => {
    const [cx, cz] = zoneCenter(d.zone)
    return { x: cx + d.lx, z: cz + d.lz, r: d.r, zone: d.zone, h: d.h }
  }),
]

colliders.push(...worldColliders)

// Portal pads: forward (to next zone) and return (to previous zone), beside the pathway gates.
export interface Gate { id: string; from: number; to: number; x: number; z: number; label: string; forward: boolean }
export const gates: Gate[] = []
for (let i = 0; i < 6; i++) {
  const [cx, cz] = zoneCenter(i)
  const nxt = (i + 1) % 6
  const prv = (i + 5) % 6
  for (const [to, forward] of [[nxt, true], [prv, false]] as [number, boolean][]) {
    const [dx, dz] = dirTo(i, to)
    // perpendicular offset: forward pad on one side, return pad on the other
    const side = forward ? 1 : -1
    gates.push({
      id: `g${i}-${to}`,
      from: i,
      to,
      x: cx + dx * 19 + -dz * 7 * side,
      z: cz + dz * 19 + dx * 7 * side,
      label: `${forward ? '→' : '←'} ${zones[to].name}`,
      forward,
    })
  }
}

export const tokens: TokenData[] = tokenFacts.map((t) => {
  const spots: Record<number, [number, number][]> = {
    0: [[-6, -10], [7, -9], [0, 13]],
    1: [[8, -15], [-17, 0], [17, 2]],
    2: [[-17, 0], [17, 0], [0, -12]],
    3: [[0, -13], [-16, 2], [16, 2]],
    4: [[-10, -13], [-15, -3], [15, -3]],
    5: [[0, -12], [-15, 2], [15, 2]],
  }
  const idx = tokenFacts.filter((x) => x.zone === t.zone).findIndex((x) => x.id === t.id)
  const [cx, cz] = zoneCenter(t.zone)
  const [lx, lz] = spots[t.zone][idx]
  return { ...t, x: cx + lx, z: cz + lz }
})

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const abx = bx - ax
  const abz = bz - az
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz)))
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz))
}

export function walkable(x: number, z: number): boolean {
  if (walkableWorld(x, z)) return true
  if (Math.hypot(x, z) < HUB_R - 0.8) return true
  for (let i = 0; i < 6; i++) {
    const [cx, cz] = zoneCenter(i)
    if (Math.hypot(x - cx, z - cz) < ZONE_R - 0.8) return true
    if (distToSegment(x, z, 0, 0, cx, cz) < PATH_HALF - 0.6) return true
    const [nx, nz] = zoneCenter(i + 1)
    if (distToSegment(x, z, cx, cz, nx, nz) < PATH_HALF - 0.6) return true
  }
  return false
}

export function zoneAt(x: number, z: number, fallback: number): number {
  let best = fallback
  let bd = 34
  for (let i = 0; i < 6; i++) {
    const [cx, cz] = zoneCenter(i)
    const d = Math.hypot(x - cx, z - cz)
    if (d < bd) { bd = d; best = i }
  }
  return best
}
