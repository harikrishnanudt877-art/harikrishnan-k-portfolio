import { MathUtils } from 'three'

/** Shared mutable scroll state. DOM writes `target`; the 3D camera rig damps `p` toward it. */
export const tl = { p: 0, target: 0, mx: 0, my: 0, intro: 0 }

export type V3 = [number, number, number]
export interface Key { p: number; pos: V3; look: V3 }

// World anchors (chapters are spaced along -Z)
export const MIND_AT: V3 = [0, 10, -150]
export const BUILD_AT: V3 = [0, 0, -300]
export const GATE_AT: V3 = [0, 0, -470]
export const STATION_R = 34
export const STATION_P0 = 0.575
export const N_STATIONS = 5
export const STATION_STEP = 0.0625
export const CH = [0, 0.24, 0.52, 0.88, 1] // chapter boundaries in scroll progress
export const TOTAL_VH = 1300 // total scroll length in viewport heights

export const stationAngle = (i: number) => MathUtils.degToRad(-100 + i * (200 / (N_STATIONS - 1)))
export const stationPos = (i: number): V3 => {
  const a = stationAngle(i)
  return [BUILD_AT[0] + STATION_R * Math.sin(a), 0, BUILD_AT[2] - STATION_R * Math.cos(a)]
}
const stationKey = (i: number): Key => {
  const a = stationAngle(i)
  const s = stationPos(i)
  return {
    p: STATION_P0 + i * STATION_STEP,
    pos: [BUILD_AT[0] + 13 * Math.sin(a), 8, BUILD_AT[2] - 13 * Math.cos(a)],
    look: [s[0], 6, s[2]],
  }
}

export const keys: Key[] = [
  // Chapter 1 — identity
  { p: 0, pos: [0, 30, 86], look: [0, 8, 0] },
  { p: 0.09, pos: [0, 6, 30], look: [0, 8, 0] },
  { p: 0.17, pos: [16, 5, 17], look: [0, 7, -4] },
  { p: 0.22, pos: [-8, 8, -70], look: [-22, 8, -140] },
  // Chapter 2 — the mind
  { p: 0.275, pos: [-18, 8, -122], look: [-34, 8, -150] },
  { p: 0.345, pos: [0, 12, -108], look: [0, 10, -150] },
  { p: 0.415, pos: [30, 14, -130], look: [0, 10, -150] },
  { p: 0.485, pos: [22, 20, -176], look: [0, 10, -150] },
  { p: 0.52, pos: [0, 16, -222], look: [0, 6, -300] },
  // Chapter 3 — the builder (one key per project station)
  { p: 0.545, pos: [0, 14, -266], look: [0, 3, -300] },
  ...Array.from({ length: N_STATIONS }, (_, i) => i).map(stationKey),
  // Chapter 4 — the next chapter
  { p: 0.88, pos: [0, 10, -392], look: [0, 12, -470] },
  { p: 0.92, pos: [0, 8, -428], look: [0, 14, -470] },
  { p: 0.96, pos: [0, 6, -447], look: [0, 18, -470] },
  { p: 1, pos: [0, 14, -458], look: [0, 44, -482] },
]

/** true while scroll progress is within [lo, hi] widened by `m` */
export const near = (lo: number, hi: number, m = 0.07) => tl.p > lo - m && tl.p < hi + m
