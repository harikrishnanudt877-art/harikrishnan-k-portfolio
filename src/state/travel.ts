import { MathUtils, Vector3 } from 'three'

/**
 * Cinematic travel between zones / worlds. Instead of a fade-and-teleport, the explorer really
 * flies through the universe: shot out of a blaster, swinging on grapple ropes, climbing a rope
 * to the sky, or streaking through a hyperspace tunnel between worlds.
 */
export type TravelKind = 'shoot' | 'glide' | 'climb' | 'universe'

export const travel = {
  active: false,
  kind: 'shoot' as TravelKind,
  t: 0, // 0..1, tweened by gsap (see actions.ts)
  dur: 2.8, // seconds
  from: new Vector3(),
  to: new Vector3(),
  hue: '#22d3ee',
  rush: 0, // 0..1 visual speed, written by the camera rig, read by TravelFX
  snap: false, // first frame: put the camera straight at its shot (no long lerp)
}

export const KIND_LABEL: Record<TravelKind, string> = {
  shoot: 'Blaster launch',
  glide: 'Grapple swing',
  climb: 'Rope climb',
  universe: 'Hyperspace jump',
}
export const KIND_HUE: Record<TravelKind, string> = {
  shoot: '#ff9a4d',
  glide: '#5eead4',
  climb: '#fbbf24',
  universe: '#a78bfa',
}

const ROTATION: TravelKind[] = ['shoot', 'glide', 'climb']
let cycle = 0
/** Rotates through the three "action" styles so every jump feels different. */
export const nextKind = (): TravelKind => ROTATION[cycle++ % ROTATION.length]

export const sm = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

const dir = new Vector3()
const side = new Vector3()

/** Position of the explorer (feet) at progress t (0..1). Writes into `out`. */
export function pathAt(out: Vector3, t0: number): Vector3 {
  const t = MathUtils.clamp(t0, 0, 1)
  const S = travel.from
  const D = travel.to
  const dist = S.distanceTo(D)
  dir.copy(D).sub(S).setY(0)
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1)
  dir.normalize()
  side.set(-dir.z, 0, dir.x) // horizontal, perpendicular to the direction of travel

  switch (travel.kind) {
    case 'shoot': {
      // hold + charge, then a ballistic arc that slams down at the destination
      const u = sm(0.07, 0.93, t)
      out.lerpVectors(S, D, u * u * (3 - 2 * u) * 0.35 + u * 0.65)
      out.y += Math.sin(Math.PI * u) * (24 + dist * 0.22)
      break
    }
    case 'glide': {
      // grapple swing: wide arc with a lazy sideways sway
      const u = sm(0.04, 0.96, t)
      out.lerpVectors(S, D, u)
      out.y += Math.sin(Math.PI * u) * (16 + dist * 0.13)
      out.addScaledVector(side, Math.sin(u * Math.PI * 2) * 7)
      break
    }
    case 'climb': {
      // up a rope, traverse across the sky, rappel down
      const H = 38 + Math.min(dist, 200) * 0.18
      const hp = sm(0.4, 0.66, t)
      const up = sm(0, 0.42, t) * (1 - sm(0.64, 1, t))
      out.lerpVectors(S, D, hp)
      out.y += up * H
      out.addScaledVector(side, Math.sin(Math.PI * hp) * 5)
      break
    }
    case 'universe': {
      // long hyperspace sweep with a gentle corkscrew
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      out.lerpVectors(S, D, e)
      const w = Math.sin(Math.PI * e)
      out.y += w * (34 + dist * 0.05)
      out.addScaledVector(side, Math.sin(e * Math.PI * 3) * 16 * w)
      out.y += Math.cos(e * Math.PI * 3) * 6 * w
      break
    }
  }
  return out
}
