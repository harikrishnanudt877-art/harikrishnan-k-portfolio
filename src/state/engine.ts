import { Vector3 } from 'three'

// Mutable, per-frame state shared between the render loop and input handlers.
export const player = {
  pos: new Vector3(0, 0, 0),
  vel: new Vector3(),
  vy: 0,
  grounded: true,
  heading: 0,
  speed: 0,
  running: false,
  cooldownUntil: 0,
  coyote: 0,
  jumpBuffer: 0,
  airJumps: 0, // double jump: air jumps used since last landing
  gliding: false,
  dashT: 0, // seconds of dash left
  dashCd: 0, // dash cooldown
  dashX: 0,
  dashZ: 1,
}

export const cam = {
  yaw: 0,
  pitch: 0.38,
  base: 11,
  dist: 11,
  extraDist: 0,
  extraPitch: 0,
  extraYaw: 0,
  shake: 0,
}

export const fx = { fov: 55, ca: 0.0007 }

export const input = {
  keys: new Set<string>(),
  joyX: 0,
  joyY: 0,
  jump: false,
  jumpHeld: false, // hold jump in the air to glide
  dash: false,
  run: false,
}

// Lightweight gameplay counters read by the achievement system.
export const stats = { jumps: 0, runMeters: 0, distance: 0 }

/** Short-lived visual bursts (rings) for dash / double jump / jump pads / bonus orbs, drawn by MoveFX. */
export interface Burst { x: number; y: number; z: number; t0: number; kind: 'dash' | 'jump' | 'pad' | 'sky' }
export const bursts: Burst[] = []
export function addBurst(x: number, y: number, z: number, kind: Burst['kind']) {
  bursts.push({ x, y, z, t0: performance.now(), kind })
  if (bursts.length > 10) bursts.shift()
}
