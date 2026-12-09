import { Camera, Group, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { fx, player } from '../state/engine'
import { pathAt, sm, travel } from '../state/travel'

const p0 = new Vector3()
const pa = new Vector3()
const pb = new Vector3()
const fwd = new Vector3()
const lastFwd = new Vector3(0, 0, 1)
const want = new Vector3()
const look = new Vector3()
const hips = new Vector3()
let pitchS = 0

const TAU = Math.PI * 2

/** Per-frame update while a travel cinematic is playing: moves the explorer along the flight path and directs the camera. */
export function stepTravel(camera: Camera, dt: number, time: number, body: Group | null, aspect = 1.6) {
  const t = travel.t
  const k = travel.kind
  pathAt(p0, t)

  // direction of travel by finite difference
  const e = 0.012
  pathAt(pa, Math.min(1, t + e))
  pathAt(pb, Math.max(0, t - e))
  fwd.copy(pa).sub(pb)
  const rawLen = fwd.length()
  if (rawLen > 1e-4) { fwd.multiplyScalar(1 / rawLen); lastFwd.copy(fwd) } else fwd.copy(lastFwd)
  const unitsPerSec = rawLen / (2 * e) / Math.max(0.5, travel.dur)
  travel.rush = MathUtils.lerp(travel.rush, MathUtils.clamp(unitsPerSec / 110, 0, 1), Math.min(1, dt * 6))

  // --- explorer
  player.pos.copy(p0)
  player.vel.set(0, 0, 0)
  player.vy = 0
  player.speed = 0
  player.grounded = false

  const horiz = Math.hypot(fwd.x, fwd.z)
  const yaw = horiz > 0.05 ? Math.atan2(fwd.x, fwd.z) : player.heading
  player.heading += (MathUtils.euclideanModulo(yaw - player.heading + Math.PI, TAU) - Math.PI) * Math.min(1, dt * 9)

  const flying = k === 'shoot' || k === 'universe'
  const elev = Math.atan2(fwd.y, horiz)
  const pitch = flying
    ? MathUtils.clamp(Math.PI / 2 - elev, 0.1, 2.9) * (1 - sm(0.86, 0.97, t)) // head leads the flight, rights itself to land
    : 0.18 + Math.sin(time * 2.6) * 0.07 // hangs from the rope, swaying
  pitchS += (pitch - pitchS) * Math.min(1, dt * 8)

  if (body) {
    body.rotation.order = 'YXZ'
    body.rotation.set(pitchS, player.heading, 0)
    hips.set(0, 0.95, 0).applyEuler(body.rotation) // pivot around the hips, not the feet
    body.position.set(p0.x - hips.x, p0.y + 0.95 - hips.y, p0.z - hips.z)
  }

  // --- camera: orbit rig around the explorer, with a per-style shot
  let r = 10
  let h = 3
  let da = 0
  let trail = 0
  let rate = 6
  switch (k) {
    case 'shoot':
      r = MathUtils.lerp(5.5, 15, sm(0.02, 0.35, t)) - sm(0.8, 1, t) * 4
      h = MathUtils.lerp(1.6, 4.5, sm(0.02, 0.4, t))
      da = MathUtils.lerp(-0.7, 0, sm(0, 0.3, t)) + sm(0.72, 1, t) * 1.5 // whips round to the landing
      trail = 4
      rate = 7
      break
    case 'glide':
      r = 15
      h = 2.5 + 3 * Math.sin(t * Math.PI)
      da = 1.15 + Math.sin(t * Math.PI * 2) * 0.35 // tracking shot from the side so the ropes read
      rate = 5
      break
    case 'climb':
      r = 10
      h = 1 + 9 * sm(0, 0.5, t) - 4 * sm(0.7, 1, t)
      da = 0.5 + t * 1.6
      rate = 5
      break
    case 'universe':
      r = MathUtils.lerp(9, 22, Math.sin(Math.PI * t))
      h = 3 + 5 * Math.sin(Math.PI * t)
      da = t * Math.PI * 0.9 - 0.6
      trail = 6
      rate = 9
      break
  }
  const portrait = aspect < 0.95 // tall phone screen: pull the camera back/up so the action still fits
  if (portrait) { r *= 1.4; h *= 1.25 }
  const a0 = horiz > 0.2 ? Math.atan2(-fwd.x, -fwd.z) : player.heading + Math.PI
  want.set(p0.x + Math.sin(a0 + da) * r, p0.y + h, p0.z + Math.cos(a0 + da) * r)
  if (trail) want.addScaledVector(fwd, -trail)
  if (travel.snap) { camera.position.copy(want); travel.snap = false } else camera.position.lerp(want, 1 - Math.exp(-rate * dt))
  const jitter = travel.rush * (flying ? 0.16 : 0.06)
  camera.position.x += (Math.random() - 0.5) * jitter
  camera.position.y += (Math.random() - 0.5) * jitter
  if (camera.position.y < 1) camera.position.y = 1
  look.set(p0.x + fwd.x * (flying ? 6 : 2), p0.y + 1.2 + fwd.y * (flying ? 6 : 2), p0.z + fwd.z * (flying ? 6 : 2))
  camera.lookAt(look)

  const pc = camera as PerspectiveCamera
  pc.fov = MathUtils.lerp(pc.fov, fx.fov + (portrait ? 10 : 0), Math.min(1, dt * 6)) // fx.fov is punched by the gsap timeline
  pc.updateProjectionMatrix()
}

/** Called when the cinematic ends: stand the body back up. */
export function resetBody(body: Group | null) {
  pitchS = 0
  travel.rush = 0
  if (body) { body.rotation.set(0, player.heading, 0); body.position.set(player.pos.x, 0, player.pos.z) }
}
