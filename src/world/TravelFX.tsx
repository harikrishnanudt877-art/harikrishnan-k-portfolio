import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three'
import { player } from '../state/engine'
import { pathAt, sm, travel } from '../state/travel'
import { transit } from '../state/transit'

const dummy = new Object3D()
const UP = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const v1 = new Vector3()
const v2 = new Vector3()
const v3 = new Vector3()
const q1 = new Quaternion()
const col = new Color()

/** deterministic pseudo-random so every flight looks the same */
const rnd = (i: number, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x) }

/* ───────── speed streaks: stretched light lines rushing past the camera ───────── */
const N_STREAK = 240
function Streaks() {
  const root = useRef<Group>(null)
  const mesh = useRef<InstancedMesh>(null)
  const seeds = useMemo(() => Array.from({ length: N_STREAK }, (_, i) => ({ a: rnd(i) * Math.PI * 2, r: 2.5 + rnd(i, 2) * 13, z: rnd(i, 3), l: 0.5 + rnd(i, 4) * 1.5, s: 0.6 + rnd(i, 5) * 0.8 })), [])
  const lastHue = useRef('')
  useFrame(({ camera, clock }) => {
    const g = root.current, m = mesh.current
    if (!g || !m) return
    const on = (travel.active || transit.active) && travel.rush > 0.04
    g.visible = on
    if (!on) return
    g.position.copy(camera.position)
    g.quaternion.copy(camera.quaternion)
    const mat = m.material as MeshBasicMaterial
    if (lastHue.current !== travel.hue) { lastHue.current = travel.hue; mat.color.set(travel.hue) }
    mat.opacity = MathUtils.clamp(travel.rush * 1.3, 0, 0.9)
    const time = clock.elapsedTime
    const depth = 90
    const stretch = 1 + travel.rush * 26
    for (let i = 0; i < N_STREAK; i++) {
      const s = seeds[i]
      const z = -(((s.z + time * (0.35 + travel.rush * 1.4) * s.s) % 1) * depth)
      dummy.position.set(Math.cos(s.a) * s.r, Math.sin(s.a) * s.r * 0.65, z)
      dummy.scale.set(1, 1, s.l * stretch)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={root} visible={false}>
      <instancedMesh ref={mesh} args={[undefined, undefined, N_STREAK]} frustumCulled={false}>
        <boxGeometry args={[0.035, 0.035, 1]} />
        <meshBasicMaterial transparent opacity={0.6} toneMapped={false} fog={false} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}

/* ───────── rope / grapple line with glowing beads and a hook ───────── */
const N_BEAD = 26
function Rope() {
  const root = useRef<Group>(null)
  const beads = useRef<InstancedMesh>(null)
  const hook = useRef<Mesh>(null)
  const core = useRef<Mesh>(null)
  const hand = useMemo(() => new Vector3(), [])
  const anchor = useMemo(() => new Vector3(), [])
  const tip = useMemo(() => new Vector3(), [])
  const lastHue = useRef('')

  useFrame(({ clock }) => {
    const g = root.current, b = beads.current, h = hook.current, c = core.current
    if (!g || !b || !h || !c) return
    const k = travel.kind
    const t = travel.t
    let ext = 0 // 0 = no rope, 1 = fully extended
    hand.set(player.pos.x, player.pos.y + 1.9, player.pos.z)

    if (travel.active && k === 'glide') {
      // three swings; each swing fires a fresh grapple hook to a point high above the arc
      const n = 3
      const seg = Math.min(n - 1, Math.floor(t * n))
      const lt = t * n - seg
      pathAt(v1, (seg + 0.5) / n)
      anchor.set(v1.x, v1.y + 34, v1.z)
      ext = sm(0, 0.22, lt) * (1 - sm(0.9, 1, lt))
    } else if (travel.active && k === 'climb') {
      if (t < 0.42) { anchor.set(travel.from.x, travel.from.y + 80, travel.from.z); ext = sm(0, 0.12, t) }
      else if (t > 0.64) { anchor.set(travel.to.x, travel.to.y + 80, travel.to.z); ext = sm(0.64, 0.74, t) }
    }

    const on = ext > 0.01
    g.visible = on
    if (!on) return
    if (lastHue.current !== travel.hue) {
      lastHue.current = travel.hue
      ;(b.material as MeshBasicMaterial).color.set(travel.hue)
      ;(h.material as MeshBasicMaterial).color.set('#ffffff')
      ;(c.material as MeshBasicMaterial).color.set(travel.hue)
    }
    tip.lerpVectors(hand, anchor, ext)
    const time = clock.elapsedTime
    const len = hand.distanceTo(tip)
    for (let i = 0; i < N_BEAD; i++) {
      const u = i / (N_BEAD - 1)
      v2.lerpVectors(hand, tip, u)
      v2.y -= Math.sin(Math.PI * u) * (1 - ext * 0.9) * 2.4 // rope sags while it is being fired
      const pulse = 0.5 + 0.5 * Math.sin(time * 14 - u * 20)
      dummy.position.copy(v2)
      dummy.scale.setScalar(0.1 + pulse * 0.16)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      b.setMatrixAt(i, dummy.matrix)
    }
    b.instanceMatrix.needsUpdate = true
    // thin core line (a stretched cylinder from hand to tip)
    v3.copy(tip).sub(hand)
    c.position.copy(hand).addScaledVector(v3, 0.5)
    c.quaternion.copy(q1.setFromUnitVectors(UP, v3.normalize()))
    c.scale.set(1, Math.max(0.01, len), 1)
    h.position.copy(tip)
    h.scale.setScalar(ext > 0.97 ? 1 : 0.6)
    h.rotation.y = time * 6
  })

  return (
    <group ref={root} visible={false}>
      <instancedMesh ref={beads} args={[undefined, undefined, N_BEAD]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial toneMapped={false} fog={false} />
      </instancedMesh>
      <mesh ref={core} frustumCulled={false}>
        <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
        <meshBasicMaterial transparent opacity={0.55} toneMapped={false} fog={false} />
      </mesh>
      <mesh ref={hook} frustumCulled={false}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshBasicMaterial toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/* ───────── blaster: muzzle flash + bolts fired along the flight, shockwave on landing ───────── */
const N_BOLT = 7
function Blaster() {
  const root = useRef<Group>(null)
  const bolts = useRef<InstancedMesh>(null)
  const flash = useRef<Mesh>(null)
  const ring = useRef<Mesh>(null)
  const ring2 = useRef<Mesh>(null)
  const lastHue = useRef('')

  useFrame(() => {
    const g = root.current, b = bolts.current, f = flash.current, r = ring.current, r2 = ring2.current
    if (!g || !b || !f || !r || !r2) return
    const on = travel.active && travel.kind === 'shoot'
    g.visible = on
    if (!on) return
    const t = travel.t
    if (lastHue.current !== travel.hue) {
      lastHue.current = travel.hue
      ;(b.material as MeshBasicMaterial).color.set(travel.hue)
      ;(f.material as MeshBasicMaterial).color.set('#fff2d6')
      ;(r.material as MeshBasicMaterial).color.set(travel.hue)
      ;(r2.material as MeshBasicMaterial).color.set('#ffffff')
    }
    // muzzle flash while charging / firing
    const fl = sm(0.0, 0.05, t) * (1 - sm(0.1, 0.2, t))
    f.visible = fl > 0.01
    f.position.set(player.pos.x, player.pos.y + 1.2, player.pos.z)
    f.scale.setScalar(0.5 + fl * 3.2)
    ;(f.material as MeshBasicMaterial).opacity = fl

    // energy bolts: each is born at the explorer and screams ahead along the flight direction
    pathAt(v3, Math.min(1, t + 0.02)); pathAt(v2, t)
    v3.sub(v2)
    if (v3.lengthSq() < 1e-6) v3.copy(travel.to).sub(travel.from)
    v3.normalize()
    for (let i = 0; i < N_BOLT; i++) {
      const born = 0.05 + i * 0.075
      const age = t - born
      const alive = age > 0 && age < 0.3
      if (!alive) { dummy.position.set(0, -999, 0); dummy.scale.setScalar(0.0001); dummy.updateMatrix(); b.setMatrixAt(i, dummy.matrix); continue }
      pathAt(v1, born)
      v1.y += 1.2
      const sway = (i % 2 === 0 ? 1 : -1) * 0.6
      v1.x += sway
      dummy.position.copy(v1).addScaledVector(v3, age * 520)
      dummy.quaternion.copy(q1.setFromUnitVectors(Z, v3))
      dummy.scale.set(1, 1, 3 + (1 - age / 0.3) * 5)
      dummy.updateMatrix()
      b.setMatrixAt(i, dummy.matrix)
    }
    b.instanceMatrix.needsUpdate = true

    // landing shockwave (two expanding rings on the ground at the destination)
    const lt = sm(0.9, 1, t)
    r.visible = r2.visible = lt > 0.001
    r.position.set(travel.to.x, travel.to.y + 0.15, travel.to.z)
    r2.position.copy(r.position)
    r.scale.setScalar(0.5 + lt * 22)
    r2.scale.setScalar(0.5 + lt * 12)
    ;(r.material as MeshBasicMaterial).opacity = (1 - lt) * 0.9
    ;(r2.material as MeshBasicMaterial).opacity = (1 - lt) * 0.7
  })

  return (
    <group ref={root} visible={false}>
      <instancedMesh ref={bolts} args={[undefined, undefined, N_BOLT]} frustumCulled={false}>
        <boxGeometry args={[0.16, 0.16, 1]} />
        <meshBasicMaterial toneMapped={false} fog={false} />
      </instancedMesh>
      <mesh ref={flash} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial transparent opacity={0} toneMapped={false} fog={false} depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1, 0.06, 8, 64]} />
        <meshBasicMaterial transparent toneMapped={false} fog={false} depthWrite={false} />
      </mesh>
      <mesh ref={ring2} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1, 0.04, 8, 64]} />
        <meshBasicMaterial transparent toneMapped={false} fog={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

/* ───────── hyperspace: glowing gates to fly through + planets drifting past ───────── */
const GATES = [0.12, 0.26, 0.4, 0.54, 0.68, 0.82]
const PLANETS: { u: number; side: number; up: number; r: number; color: string }[] = [
  { u: 0.2, side: 1, up: 30, r: 22, color: '#f472b6' },
  { u: 0.38, side: -1, up: -20, r: 34, color: '#38bdf8' },
  { u: 0.58, side: 1, up: 18, r: 16, color: '#fbbf24' },
  { u: 0.74, side: -1, up: 36, r: 26, color: '#a78bfa' },
]
function Hyperspace() {
  const root = useRef<Group>(null)
  const gates = useRef<(Mesh | null)[]>([])
  const planets = useRef<(Mesh | null)[]>([])
  const lastHue = useRef('')

  useFrame(() => {
    const g = root.current
    if (!g) return
    const on = travel.active && travel.kind === 'universe'
    g.visible = on
    if (!on) return
    const t = travel.t
    const hueChanged = lastHue.current !== travel.hue
    lastHue.current = travel.hue
    // fixed frame of reference for the whole flight
    v3.copy(travel.to).sub(travel.from).setY(0)
    if (v3.lengthSq() < 1e-6) v3.set(0, 0, 1)
    v3.normalize()
    const sx = -v3.z, sz = v3.x

    GATES.forEach((u, i) => {
      const m = gates.current[i]
      if (!m) return
      pathAt(v1, u)
      pathAt(v2, Math.min(1, u + 0.02))
      v2.sub(v1).normalize()
      m.position.copy(v1)
      m.quaternion.copy(q1.setFromUnitVectors(Z, v2))
      const passed = sm(u - 0.015, u + 0.05, t) // flares as the explorer passes through
      m.scale.setScalar(1 + passed * 2.2)
      const mat = m.material as MeshBasicMaterial
      mat.opacity = (1 - passed) * 0.95
      if (hueChanged) mat.color.set(travel.hue)
      m.rotation.z += 0.02 * (i % 2 ? 1 : -1)
      m.visible = passed < 0.99
    })
    PLANETS.forEach((p, i) => {
      const m = planets.current[i]
      if (!m) return
      pathAt(v1, p.u)
      m.position.set(v1.x + sx * p.side * (p.r + 46), v1.y + p.up, v1.z + sz * p.side * (p.r + 46))
      m.scale.setScalar(p.r)
      m.rotation.y = t * 3 + i
      col.set(p.color)
      ;(m.material as MeshBasicMaterial).color.copy(col)
    })
  })

  return (
    <group ref={root} visible={false}>
      {GATES.map((_, i) => (
        <mesh key={i} ref={(el) => { gates.current[i] = el }} frustumCulled={false}>
          <torusGeometry args={[8, 0.28, 10, 56]} />
          <meshBasicMaterial transparent opacity={0.95} toneMapped={false} fog={false} depthWrite={false} />
        </mesh>
      ))}
      {PLANETS.map((_, i) => (
        <mesh key={i} ref={(el) => { planets.current[i] = el }} frustumCulled={false}>
          <icosahedronGeometry args={[1, 2]} />
          <meshBasicMaterial toneMapped={false} fog={false} wireframe />
        </mesh>
      ))}
    </group>
  )
}

/** Mounted once in the game Scene. Everything is hidden unless a travel cinematic is playing. */
export default function TravelFX() {
  return (
    <>
      <Streaks />
      <Rope />
      <Blaster />
      <Hyperspace />
    </>
  )
}
