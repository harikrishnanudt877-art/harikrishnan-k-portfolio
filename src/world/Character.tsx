import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils } from 'three'
import { player } from '../state/engine'
import { sfx } from '../state/audio'
import { travel } from '../state/travel'

const WALK = 9

/** Procedural articulated explorer: hips/legs/arms/head pivots driven by speed & airborne state. */
export default function Character() {
  const root = useRef<Group>(null)
  const torso = useRef<Group>(null)
  const head = useRef<Group>(null)
  const lArm = useRef<Group>(null)
  const rArm = useRef<Group>(null)
  const lLeg = useRef<Group>(null)
  const rLeg = useRef<Group>(null)
  const phase = useRef(0)
  const lastSign = useRef(1)
  const air = useRef(0)

  const suit = useMemo(() => ({ color: '#1a2d58', metalness: 0.6, roughness: 0.38 }), [])
  const armor = useMemo(() => ({ color: '#2b4a86', metalness: 0.75, roughness: 0.28 }), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const sp = player.speed
    const moving = sp > 0.4
    const run = player.running && sp > WALK * 0.7
    const t = s.clock.elapsedTime
    phase.current += dt * (moving ? 5.5 + sp * 0.55 : 0)
    const amp = MathUtils.clamp(sp / WALK, 0, 1.6) * (run ? 0.85 : 0.65)
    const sw = Math.sin(phase.current) * amp
    const k = Math.min(1, dt * 14)
    air.current = MathUtils.lerp(air.current, player.grounded ? 0 : 1, Math.min(1, dt * 12))
    const a = air.current

    if (player.grounded && moving) {
      const sign = Math.sign(Math.sin(phase.current)) || 1
      if (sign !== lastSign.current) { lastSign.current = sign; sfx.step(run) }
    }

    // Lean into lateral momentum and brace slightly as the explorer lands.
    if (root.current) {
      const sideways = player.vel.x*Math.cos(player.heading) - player.vel.z*Math.sin(player.heading)
      root.current.rotation.z = MathUtils.damp(root.current.rotation.z, MathUtils.clamp(sideways*.022,-.18,.18),8,dt)
    }
    const set = (g: Group | null, x: number, z = 0) => {
      if (!g) return
      g.rotation.x = MathUtils.lerp(g.rotation.x, x, k)
      g.rotation.z = MathUtils.lerp(g.rotation.z, z, k)
    }
    // legs: stride on ground, tuck/spread in air (rising vs falling)
    const rising = player.vy > 0
    // travel cinematic: superhero flight pose (shoot / hyperspace) or hanging on a rope (swing / climb)
    const tr = travel.active
    const fly = tr && (travel.kind === 'shoot' || travel.kind === 'universe')
    const climbing = tr && travel.kind === 'climb'
    const wob = Math.sin(t * (climbing ? 11 : 6))
    if (tr) {
      set(lLeg.current, fly ? 0.12 : 0.2 + wob * (climbing ? 0.55 : 0.2))
      set(rLeg.current, fly ? 0.18 : 0.2 - wob * (climbing ? 0.55 : 0.2))
      set(lArm.current, fly ? -2.9 : -2.75 + (climbing ? wob * 0.5 : 0), fly ? 0.08 : 0.15)
      set(rArm.current, fly ? -2.9 : -2.75 - (climbing ? wob * 0.5 : 0), fly ? -0.08 : -0.15)
    } else {
      set(lLeg.current, MathUtils.lerp(sw, rising ? -0.7 : 0.35, a))
      set(rLeg.current, MathUtils.lerp(-sw, rising ? 0.3 : -0.25, a))
      set(lArm.current, MathUtils.lerp(-sw * 1.1, -2.4, a), MathUtils.lerp(0.05, 0.5, a))
      set(rArm.current, MathUtils.lerp(sw * 1.1, -2.4, a), MathUtils.lerp(-0.05, -0.5, a))
    }

    if (torso.current) {
      const lean = MathUtils.clamp(sp / 15, 0, 1) * (run ? 0.38 : 0.16)
      torso.current.rotation.x = MathUtils.lerp(torso.current.rotation.x, lean + a * 0.1, k)
      torso.current.rotation.y = MathUtils.lerp(torso.current.rotation.y, moving ? sw * -0.18 : 0, k)
      const breathe = moving ? 0 : Math.sin(t * 1.8) * 0.012
      torso.current.scale.y = 1 + breathe
      torso.current.position.y = 0.95 + (moving && !a ? Math.abs(Math.sin(phase.current)) * 0.06 : 0)
    }
    if (head.current) {
      head.current.rotation.y = moving ? 0 : Math.sin(t * 0.6) * 0.35
      head.current.rotation.x = MathUtils.lerp(head.current.rotation.x, -(torso.current?.rotation.x ?? 0) * 0.7, k)
    }
    if (root.current) root.current.position.y = travel.active ? 0 : player.pos.y // while travelling the parent group carries the height
  })

  return (
    <group ref={root}>
      {/* legs */}
      {[-1, 1].map((sd) => (
        <group key={sd} ref={sd < 0 ? lLeg : rLeg} position={[sd * 0.17, 0.95, 0]}>
          <mesh position={[0, -0.28, 0]}><capsuleGeometry args={[0.1, 0.38, 4, 8]} /><meshStandardMaterial {...suit} /></mesh>
          <mesh position={[0, -0.62, 0.02]}><capsuleGeometry args={[0.085, 0.3, 4, 8]} /><meshStandardMaterial {...armor} /></mesh>
          <mesh position={[0, -0.88, 0.07]}><boxGeometry args={[0.18, 0.1, 0.3]} /><meshStandardMaterial color="#0b1328" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, -0.84, 0.0]}><boxGeometry args={[0.19, 0.03, 0.2]} /><meshBasicMaterial color="#22d3ee" /></mesh>
        </group>
      ))}
      <group ref={torso} position={[0, 0.95, 0]}>
        {/* torso & pelvis */}
        <mesh position={[0, 0.3, 0]}><capsuleGeometry args={[0.24, 0.32, 6, 12]} /><meshStandardMaterial {...suit} /></mesh>
        <mesh position={[0, 0.42, 0.2]}><boxGeometry args={[0.32, 0.22, 0.06]} /><meshStandardMaterial {...armor} /></mesh>
        <mesh position={[0, 0.42, 0.235]}><boxGeometry args={[0.1, 0.1, 0.01]} /><meshBasicMaterial color="#22d3ee" /></mesh>
        <mesh position={[0, 0.08, 0]}><torusGeometry args={[0.22, 0.03, 8, 20]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        {/* backpack with pulsing core */}
        <mesh position={[0, 0.38, -0.27]}><boxGeometry args={[0.34, 0.46, 0.18]} /><meshStandardMaterial {...armor} /></mesh>
        <mesh position={[0, 0.4, -0.37]}><cylinderGeometry args={[0.07, 0.07, 0.03, 12]} /><meshBasicMaterial color="#67e8f9" /></mesh>
        {/* shoulders & arms */}
        {[-1, 1].map((sd) => (
          <group key={sd} ref={sd < 0 ? lArm : rArm} position={[sd * 0.34, 0.52, 0]}>
            <mesh><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial {...armor} /></mesh>
            <mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.07, 0.3, 4, 8]} /><meshStandardMaterial {...suit} /></mesh>
            <mesh position={[0, -0.52, 0.02]}><capsuleGeometry args={[0.06, 0.22, 4, 8]} /><meshStandardMaterial {...armor} /></mesh>
            <mesh position={[0, -0.7, 0.02]}><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial color="#0b1328" /></mesh>
            {sd > 0 && <mesh position={[0.05, -0.4, 0.07]}><boxGeometry args={[0.03, 0.14, 0.04]} /><meshBasicMaterial color="#22d3ee" /></mesh>}
          </group>
        ))}
        {/* head: helmet + visor */}
        <group ref={head} position={[0, 0.78, 0]}>
          <mesh><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#1b2f58" metalness={0.5} roughness={0.35} /></mesh>
          <mesh position={[0, 0.01, 0.1]} scale={[1, 0.62, 0.7]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#020a14" emissive="#22d3ee" emissiveIntensity={1.1} metalness={0.8} roughness={0.1} /></mesh>
          <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.04, 0.05, 0.22]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        </group>
      </group>
      {/* ground glow ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.55, 0.62, 32]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.5} />
      </mesh>
    </group>
  )
}
