import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { addBurst, cam, fx, input, player, stats } from '../state/engine'
import { pads, skyOrbs } from './pads'
import { useStore, nextBanner } from '../state/store'
import { HUB_R, colliders, gates, items, tokens, walkable, zoneAt } from './layout'
import { warpTo } from '../state/actions'
import { setZoneAudio, sfx } from '../state/audio'
import { orbs, portals, returnPos } from './universe'
import { travelWorld } from '../state/actions'
import Character from './Character'
import { travel } from '../state/travel'
import { transit } from '../state/transit'
import { resetBody, stepTravel } from './travelRig'

const WALK = 9
const SPRINT = 15
const GRAVITY = 32
const JUMP_V = 11
const STEP = 0.4
const tmp = new Vector3()
const look = new Vector3()

let padCool = 0

export default function Player() {
  const body = useRef<Group>(null)
  const { camera } = useThree()
  const lastNear = useRef<string | null>(null)
  const wasTravel = useRef(false)

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = useStore.getState()
    // title screen: slow cinematic orbit around the Nexus
    if (s.mode === 'boot') {
      const a = state.clock.elapsedTime * 0.05 + 0.6
      tmp.set(Math.cos(a) * 66, 19 + Math.sin(a * 1.7) * 3, Math.sin(a) * 66)
      camera.position.lerp(tmp, Math.min(1, dt * 2))
      look.set(0, 9, 0)
      camera.lookAt(look)
      if (!s.inHub) useStore.setState({ inHub: true })
      return
    }
    // travel cinematic (rope swing / climb / blaster launch / hyperspace): the rig owns the explorer and camera
    if (transit.active) return // the world-to-world flight (TransitScene) owns the camera
    if (travel.active) {
      wasTravel.current = true
      stepTravel(camera, dt, state.clock.elapsedTime, body.current, state.size.width / state.size.height)
      return
    }
    if (wasTravel.current) { wasTravel.current = false; resetBody(body.current) }
    const frozen = s.mode !== 'play' || !!s.panelId || s.warping || s.cinematic
    const hubNow = Math.hypot(player.pos.x, player.pos.z) < HUB_R + 6
    if (hubNow !== s.inHub) useStore.setState({ inHub: hubNow })

    // --- input vector (camera-relative)
    let ix = input.joyX
    let iz = input.joyY
    const k = input.keys
    if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) ix += 1
    if (k.has('KeyW') || k.has('ArrowUp')) iz -= 1
    if (k.has('KeyS') || k.has('ArrowDown')) iz += 1
    const len = Math.hypot(ix, iz)
    if (len > 1) { ix /= len; iz /= len }

    const sprint = k.has('ShiftLeft') || k.has('ShiftRight') || input.run
    player.running = sprint
    const target = frozen ? 0 : (sprint ? SPRINT : WALK) * Math.min(1, len)
    const yaw = cam.yaw + cam.extraYaw
    const wx = ix * Math.cos(yaw) + iz * Math.sin(yaw)
    const wz = -ix * Math.sin(yaw) + iz * Math.cos(yaw)
    if (len > 0.05 && !frozen) {
      const diff = MathUtils.euclideanModulo(Math.atan2(wx, wz) - player.heading + Math.PI, Math.PI * 2) - Math.PI
      player.heading += diff * Math.min(1, dt * 12)
    }
    const accel = Math.min(1, dt * (player.grounded ? 10 : 3.5))
    player.vel.x = MathUtils.lerp(player.vel.x, len > 0.05 ? (wx / Math.max(len, 0.0001)) * target : 0, accel)
    player.vel.z = MathUtils.lerp(player.vel.z, len > 0.05 ? (wz / Math.max(len, 0.0001)) * target : 0, accel)
    // dash: a short burst of speed in the move direction (Q / F, or the Dash button)
    player.dashCd = Math.max(0, player.dashCd - dt)
    if (input.dash) {
      input.dash = false
      if (!frozen && player.dashCd <= 0) {
        player.dashT = 0.22
        player.dashCd = 0.85
        player.dashX = len > 0.05 ? wx / Math.max(len, 0.0001) : Math.sin(player.heading)
        player.dashZ = len > 0.05 ? wz / Math.max(len, 0.0001) : Math.cos(player.heading)
        sfx.dash()
        cam.shake = Math.max(cam.shake, 0.12)
        addBurst(player.pos.x, player.pos.y + 0.1, player.pos.z, 'dash')
      }
    }
    if (player.dashT > 0) {
      player.dashT -= dt
      player.vel.x = player.dashX * 24
      player.vel.z = player.dashZ * 24
      player.heading = Math.atan2(player.dashX, player.dashZ)
      if (player.vy < 0) player.vy *= 0.4 // floaty dash in the air
    }
    player.speed = Math.hypot(player.vel.x, player.vel.z)

    // --- vertical physics: ground height from walkable colliders (stand on pedestals)
    let ground = 0
    for (const c of colliders) {
      if (c.h > 0 && player.pos.y >= c.h - STEP && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < c.r + 0.2) ground = Math.max(ground, c.h)
    }
    if (input.jump) { player.jumpBuffer = 0.15; input.jump = false }
    player.jumpBuffer = Math.max(0, player.jumpBuffer - dt)
    player.coyote = player.grounded ? 0.1 : Math.max(0, player.coyote - dt)
    if (player.jumpBuffer > 0 && player.coyote > 0 && !frozen) {
      player.vy = JUMP_V
      player.grounded = false
      player.coyote = 0
      player.jumpBuffer = 0
      stats.jumps++
      sfx.jump()
    } else if (player.jumpBuffer > 0 && !frozen && !player.grounded && player.coyote <= 0 && player.airJumps < 1) {
      // double jump
      player.vy = JUMP_V * 0.95
      player.airJumps++
      player.jumpBuffer = 0
      stats.jumps++
      sfx.doubleJump()
      addBurst(player.pos.x, player.pos.y + 0.1, player.pos.z, 'jump')
    }

    // jump pads (Nexus) launch you skyward; bonus sky orbs float above them
    if (!frozen && s.world === null) {
      const now = performance.now()
      for (const p of pads) {
        if (now > padCool && player.pos.y < 1.3 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.9) {
          padCool = now + 600
          player.vy = 20
          player.grounded = false
          player.coyote = 0
          player.airJumps = 0
          sfx.pad()
          cam.shake = Math.max(cam.shake, 0.18)
          addBurst(p.x, 0.15, p.z, 'pad')
          break
        }
      }
      for (const o of skyOrbs) {
        if (!s.sky.includes(o.id) && Math.hypot(player.pos.x - o.x, player.pos.z - o.z) < 2 && Math.abs(player.pos.y + 1 - o.y) < 2) {
          addBurst(o.x, o.y, o.z, 'sky')
          s.collectSky(o.id)
        }
      }
    }
    if (!player.grounded || player.pos.y > ground + 0.01) {
      player.vy -= GRAVITY * dt
      // glide: hold jump while falling to float down slowly
      player.gliding = input.jumpHeld && !frozen && player.vy < -2 && player.pos.y > ground + 1.2
      if (player.gliding) player.vy = Math.max(player.vy, -3.4)
      const impact = player.vy
      player.pos.y += player.vy * dt
      if (player.pos.y <= ground) {
        player.pos.y = ground
        player.vy = 0
        if (!player.grounded) {
          player.grounded = true
          if (impact < -6) { sfx.land(); cam.shake = Math.min(0.35, -impact * 0.012) }
        }
      } else player.grounded = false
    } else { player.pos.y = ground; player.grounded = true }
    if (player.grounded) { player.airJumps = 0; player.gliding = false }

    // --- horizontal move with wall + collider resolution (axis separated)
    const nx = player.pos.x + player.vel.x * dt
    const nz = player.pos.z + player.vel.z * dt
    const hits = (x: number, z: number) => {
      if (!walkable(x, z)) return true
      for (const c of colliders) if (player.pos.y < c.h - STEP && Math.hypot(x - c.x, z - c.z) < c.r + 0.5) return true
      return false
    }
    const ox = player.pos.x
    const oz = player.pos.z
    if (!hits(nx, player.pos.z)) player.pos.x = nx
    if (!hits(player.pos.x, nz)) player.pos.z = nz
    const moved = Math.hypot(player.pos.x - ox, player.pos.z - oz)
    stats.distance += moved
    if (sprint) stats.runMeters += moved

    // --- zone tracking
    const z = zoneAt(player.pos.x, player.pos.z, s.zone)
    if (z !== s.zone && !s.warping) {
      useStore.getState().enterZone(z)
      setZoneAudio(z)
    }

    // --- nearest interactable
    let near: string | null = null
    let nd = Infinity
    for (const it of items) {
      const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z)
      if (d < it.r && d < nd) { nd = d; near = it.id }
    }
    if (near !== lastNear.current) {
      lastNear.current = near
      useStore.setState({ nearId: near })
    }

    // --- tokens + portals
    if (!frozen) {
      for (const t of tokens) {
        if (s.collected.includes(t.id)) continue
        if (Math.hypot(player.pos.x - t.x, player.pos.z - t.z) < 1.9 && player.pos.y < 3) s.collect(t.id)
      }
      if (performance.now() > player.cooldownUntil) {
        for (const g of gates) {
          if (Math.hypot(player.pos.x - g.x, player.pos.z - g.z) < 2.2 && player.pos.y < 1.5) { warpTo(g.to); break }
        }
      }
    }

    // --- worlds: orbs, hub portals, return portal
    if (!frozen) {
      if (s.world !== null) {
        for (const o of orbs) {
          if (o.world === s.world && Math.hypot(player.pos.x - o.x, player.pos.z - o.z) < 1.9 && Math.abs(player.pos.y + 1 - o.y) < 2.4) s.collectOrb(o.id)
        }
      }
      if (performance.now() > player.cooldownUntil) {
        if (s.world === null) {
          for (const p of portals) if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 2.3 && player.pos.y < 1.5) { travelWorld(p.world); break }
        } else {
          const [rx, rz] = returnPos(s.world)
          if (Math.hypot(player.pos.x - rx, player.pos.z - rz) < 2.3) travelWorld(null)
        }
      }
    }

    // --- visuals
    if (body.current) {
      body.current.position.set(player.pos.x, 0, player.pos.z)
      body.current.rotation.y = player.heading
    }

    // --- camera: follow, look-ahead, speed FOV, landing shake, ground clamp
    cam.shake = Math.max(0, cam.shake - dt * 1.2)
    const pitch = MathUtils.clamp(cam.pitch + cam.extraPitch, 0.1, 1.2)
    const dist = cam.dist + cam.extraDist
    const cy = player.pos.y + Math.sin(pitch) * dist + 1.7
    const horiz = Math.cos(pitch) * dist
    tmp.set(player.pos.x + Math.sin(yaw) * horiz, Math.max(0.9, cy), player.pos.z + Math.cos(yaw) * horiz)
    camera.position.lerp(tmp, Math.min(1, dt * 7))
    if (cam.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * cam.shake * 0.4
      camera.position.y += (Math.random() - 0.5) * cam.shake * 0.4
    }
    look.set(player.pos.x + player.vel.x * 0.18, player.pos.y + 1.5, player.pos.z + player.vel.z * 0.18)
    if (player.speed < 1) camera.position.y += Math.sin(state.clock.elapsedTime * 0.7) * 0.012 // idle breathing
    camera.lookAt(look)
    const pc = camera as PerspectiveCamera
    const fovTarget = fx.fov + MathUtils.clamp(player.speed - WALK, 0, 6) * 1.2
    pc.fov = MathUtils.lerp(pc.fov, fovTarget, Math.min(1, dt * 6))
    pc.updateProjectionMatrix()
    void nextBanner
  })

  return (
    <group ref={body}>
      <Character />
      <pointLight position={[0, 1.6, 0.4]} color="#38bdf8" intensity={5} distance={8} />
    </group>
  )
}
