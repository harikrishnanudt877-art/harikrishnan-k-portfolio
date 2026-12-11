import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, Color, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera } from 'three'
import { sfx } from '../state/audio'
import { fx } from '../state/engine'
import { travel } from '../state/travel'
import { useStore } from '../state/store'
import { ORIGIN_Y, THEMES, abortTransit, bestTarget, stepTransit, transit, type Theme } from '../state/transit'

function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const TAU = Math.PI * 2

/* ───────── camera + simulation ───────── */
function Rig() {
  useFrame(({ camera }, dt0) => {
    const dt = Math.min(dt0, 0.05)
    stepTransit(dt)
    const T = transit
    if (!T.active) return
    const u = Math.min(1, T.t / 3)
    const e = u * u * (3 - 2 * u) // launch: swing from a front-side hero shot round to the chase camera
    const push = T.phase === 'approach' ? Math.min(1, (T.t - (T.dur - 5)) / 3) * 3 : 0
    const j = T.shake * 0.28
    camera.position.set(
      T.sx * 0.55 + (1 - e) * 5.5 + (Math.random() - 0.5) * j,
      ORIGIN_Y + T.sy * 0.5 + (1 - e) * 1.6 + e * 2.7 + (Math.random() - 0.5) * j,
      T.z + (1 - e) * -8 + e * (11 - push),
    )
    camera.lookAt(T.sx * 0.7, ORIGIN_Y + T.sy * 0.7 + 0.5, T.z - 4 - 18 * e)
    const pc = camera as PerspectiveCamera
    pc.fov += ((64 + (T.speed / 70) * 14 + push * 3) - pc.fov) * Math.min(1, dt * 4)
    pc.updateProjectionMatrix()
    travel.rush = Math.min(1, (T.speed / 60) * (0.3 + 0.7 * e))
    travel.hue = T.hue
    fx.ca += (0.0007 - fx.ca) * Math.min(1, dt * 4)
    if (T.shake > 0.5) fx.ca = Math.max(fx.ca, 0.004)
  })
  return null
}

/** Keeps its children at the ship's z (for infinite floors, walls and skies). */
function Follow({ children, x = 0, y = 0 }: { children: ReactNode; x?: number; y?: number }) {
  const g = useRef<Group>(null)
  useFrame(() => { if (g.current) g.current.position.set(x, y, transit.z) })
  return <group ref={g}>{children}</group>
}

/** Instanced scenery that endlessly streams past the ship. */
interface Made { x: number; y: number; sx: number; sy: number; sz: number; spin?: number }
function Recycle({ n, range, seed, make, bob = 0, children }: { n: number; range: number; seed: number; make: (r: () => number, i: number) => Made; bob?: number; children: ReactNode }) {
  const ref = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const items = useMemo(() => { const r = rng(seed); return Array.from({ length: n }, (_, i) => ({ ...make(r, i), zb: (i / n) * range, rot: r() * TAU })) }, [n, range, seed, make])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const d = -transit.z
    const t = clock.elapsedTime
    for (let i = 0; i < n; i++) {
      const it = items[i]
      let a = (it.zb - d) % range
      if (a < 0) a += range
      o.position.set(it.x, it.y + (bob ? Math.sin(t * 1.2 + i) * bob : 0), transit.z - a + 20)
      o.rotation.set(0, it.rot + t * (it.spin ?? 0), 0)
      o.scale.set(it.sx, it.sy, it.sz)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>{children}</instancedMesh>
}

/** Gradient sky / water backdrop that follows the camera. */
const BG_V = /* glsl */ `varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
const BG_F = /* glsl */ `varying float vY; uniform vec3 uTop; uniform vec3 uBot; void main(){ gl_FragColor = vec4(mix(uBot,uTop,smoothstep(-0.25,0.85,vY)),1.0); }`
function Backdrop({ top, bottom }: { top: string; bottom: string }) {
  const m = useRef<Mesh>(null)
  const u = useMemo(() => ({ uTop: { value: new Color(top) }, uBot: { value: new Color(bottom) } }), [top, bottom])
  useFrame(({ camera }) => { m.current?.position.copy(camera.position) })
  return (
    <mesh ref={m} renderOrder={-5}>
      <sphereGeometry args={[900, 24, 16]} />
      <shaderMaterial uniforms={u} vertexShader={BG_V} fragmentShader={BG_F} side={BackSide} depthWrite={false} fog={false} />
    </mesh>
  )
}

/* ───────── the vehicles (one per terrain) ───────── */
const Metal = ({ c = '#c9d3ea' }: { c?: string }) => <meshStandardMaterial color={c} metalness={0.8} roughness={0.28} />
const Glow = ({ c }: { c: string }) => <meshBasicMaterial color={c} toneMapped={false} />

function PodModel({ hue }: { hue: string }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.72, 0.72, 3.4, 18]} /><Metal c="#dfe6f7" /></mesh>
      <mesh position={[0, 0, -1.7]}><sphereGeometry args={[0.72, 18, 12]} /><Metal c="#dfe6f7" /></mesh>
      <mesh position={[0, 0, 1.7]}><sphereGeometry args={[0.72, 18, 12]} /><Metal c="#b9c4e0" /></mesh>
      <mesh position={[0, 0.3, -1.2]} scale={[0.85, 0.5, 1.3]}><sphereGeometry args={[0.55, 14, 10]} /><meshStandardMaterial color="#06101f" emissive="#22d3ee" emissiveIntensity={0.8} metalness={1} roughness={0.1} /></mesh>
      {[-0.9, 0.2, 1.3].map((z) => <mesh key={z} position={[0, 0, z]}><torusGeometry args={[0.86, 0.07, 8, 28]} /><Glow c={hue} /></mesh>)}
      <mesh position={[0, -0.78, 0]}><boxGeometry args={[1.3, 0.12, 3]} /><Glow c={hue} /></mesh>
    </group>
  )
}
function SubModel({ hue, prop }: { hue: string; prop: RefObject<Group | null> }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.78, 2.6, 8, 18]} /><meshStandardMaterial color="#f2c230" metalness={0.5} roughness={0.35} /></mesh>
      <mesh position={[0, 0.85, 0.1]}><boxGeometry args={[0.7, 0.55, 1.1]} /><meshStandardMaterial color="#e0a820" metalness={0.5} roughness={0.4} /></mesh>
      <mesh position={[0, 1.35, 0.1]}><cylinderGeometry args={[0.05, 0.05, 0.6, 6]} /><Metal /></mesh>
      <mesh position={[0, 0.15, -1.9]} scale={[1, 0.8, 0.6]}><sphereGeometry args={[0.6, 14, 10]} /><meshStandardMaterial color="#082032" emissive="#7dffe9" emissiveIntensity={0.9} metalness={1} roughness={0.1} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.95, 0, 1.4]} rotation={[0, 0, s * 0.2]}><boxGeometry args={[0.9, 0.08, 0.7]} /><Glow c={hue} /></mesh>)}
      <group ref={prop} position={[0, 0, 2.5]}>{[0, 1, 2].map((k) => <mesh key={k} rotation={[0, 0, (k * Math.PI * 2) / 3]} position={[0, 0, 0]}><boxGeometry args={[0.14, 1.4, 0.05]} /><Metal c="#9fb0d6" /></mesh>)}</group>
      <mesh position={[0, 0, -4.2]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[1.1, 3.4, 16, 1, true]} /><meshBasicMaterial color="#d9fbff" transparent opacity={0.13} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}
function TankModel({ hue }: { hue: string }) {
  return (
    <group>
      <mesh position={[0, 0.1, 0]}><boxGeometry args={[2.3, 0.75, 3.6]} /><meshStandardMaterial color="#4b5a43" metalness={0.6} roughness={0.5} /></mesh>
      <mesh position={[0, 0.62, 0.3]}><cylinderGeometry args={[0.85, 1, 0.55, 10]} /><meshStandardMaterial color="#5a6b50" metalness={0.6} roughness={0.45} /></mesh>
      {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.7, -1.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.12, 2.4, 8]} /><Metal c="#2b3340" /></mesh>)}
      <mesh position={[0, 0.9, 0.5]} scale={[0.9, 0.45, 0.9]}><sphereGeometry args={[0.55, 12, 10]} /><meshStandardMaterial color="#06101f" emissive="#ffb02e" emissiveIntensity={0.8} metalness={1} roughness={0.1} /></mesh>
      {[[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x * 1.0, -0.38, z]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.5, 18]} /><meshBasicMaterial color={hue} transparent opacity={0.85} blending={AdditiveBlending} toneMapped={false} depthWrite={false} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 1.2, 0.05, 0]}><boxGeometry args={[0.1, 0.5, 3.2]} /><Glow c={hue} /></mesh>)}
    </group>
  )
}
function JetModel({ hue }: { hue: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.6]}><coneGeometry args={[0.5, 3, 14]} /><Metal c="#e6ecfa" /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 1]}><cylinderGeometry args={[0.5, 0.6, 2.4, 14]} /><Metal c="#c3cde6" /></mesh>
      <mesh position={[0, 0.34, -0.5]} scale={[0.8, 0.55, 1.6]}><sphereGeometry args={[0.5, 14, 10]} /><meshStandardMaterial color="#0b1830" emissive="#38bdf8" emissiveIntensity={0.8} metalness={1} roughness={0.1} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 1.7, -0.05, 1.1]} rotation={[0, s * -0.55, s * 0.05]}><boxGeometry args={[3.2, 0.07, 1.5]} /><meshStandardMaterial color="#9fb0d6" metalness={0.8} roughness={0.35} emissive={hue} emissiveIntensity={0.25} /></mesh>
          <mesh position={[s * 0.45, 0.55, 2]} rotation={[0, 0, s * 0.25]}><boxGeometry args={[0.07, 0.95, 0.7]} /><Metal c="#b9c4e0" /></mesh>
          <mesh position={[s * 3.2, -0.05, 0.4]}><boxGeometry args={[0.07, 0.14, 0.7]} /><Glow c={hue} /></mesh>
        </group>
      ))}
    </group>
  )
}
function FighterModel({ hue }: { hue: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.8]} scale={[1, 1, 0.55]}><octahedronGeometry args={[1.5, 0]} /><Metal c="#2a2f4a" /></mesh>
      <mesh position={[0, 0.3, -0.7]} scale={[0.7, 0.4, 1.2]}><sphereGeometry args={[0.5, 12, 10]} /><meshStandardMaterial color="#10061f" emissive="#fb7185" emissiveIntensity={0.9} metalness={1} roughness={0.1} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 1.7, 0, 0.7]} rotation={[0, s * 0.7, s * -0.12]}><boxGeometry args={[2.6, 0.07, 1.1]} /><meshStandardMaterial color="#3a4066" metalness={0.8} roughness={0.35} emissive={hue} emissiveIntensity={0.35} /></mesh>
          <mesh position={[s * 1.1, 0, 1.5]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.32, 0.4, 1.8, 10]} /><Metal c="#4a5078" /></mesh>
          <mesh position={[s * 1.1, 0, 2.5]}><sphereGeometry args={[0.38, 10, 8]} /><meshBasicMaterial color={hue} transparent opacity={0.9} blending={AdditiveBlending} toneMapped={false} depthWrite={false} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Ship({ theme }: { theme: Theme }) {
  const g = useRef<Group>(null)
  const glow = useRef<Mesh>(null)
  const motorTime = useRef(0)
  const prop = useRef<Group>(null)
  const prev = useRef({ x: 0, y: 0 })
  useFrame(({ clock }, dt) => {
    const T = transit
    const o = g.current
    if (!o) return
    motorTime.current+=dt
    if(motorTime.current>=.25){ motorTime.current=0; sfx.motor(theme,T.speed/THEMES[theme].speed) }
    const d = Math.max(dt, 1e-3)
    const vx = (T.sx - prev.current.x) / d
    const vy = (T.sy - prev.current.y) / d
    prev.current.x = T.sx; prev.current.y = T.sy
    const hover = theme === 'land' ? Math.sin(clock.elapsedTime * 6) * 0.06 : 0
    o.position.set(T.sx, T.sy + hover, T.z)
    const k = Math.min(1, dt * 6)
    o.rotation.z += (-vx * 0.05 - o.rotation.z) * k
    o.rotation.x += (vy * 0.035 - o.rotation.x) * k
    o.visible = T.inv <= 0 || Math.floor(clock.elapsedTime * 14) % 2 === 0 // blink while shields are rebooting
    if (prop.current) prop.current.rotation.z += dt * 30
    if (glow.current) glow.current.scale.setScalar(0.7 + (T.speed / 60) * 0.6 + Math.sin(clock.elapsedTime * 40) * 0.08 + (T.firing ? 0.15 : 0))
  })
  const hue = transit.hue
  const gz = theme === 'ocean' ? 3.1 : theme === 'tunnel' ? 2.6 : theme === 'land' ? 2.2 : theme === 'space' ? 3.1 : 2.9
  return (
    <group ref={g}>
      {theme === 'tunnel' && <PodModel hue={hue} />}
      {theme === 'ocean' && <SubModel hue={hue} prop={prop} />}
      {theme === 'land' && <TankModel hue={hue} />}
      {theme === 'sky' && <JetModel hue={hue} />}
      {theme === 'space' && <FighterModel hue={hue} />}
      <mesh ref={glow} position={[0, 0, gz]}><sphereGeometry args={[0.5, 14, 12]} /><meshBasicMaterial color={hue} transparent opacity={0.9} blending={AdditiveBlending} toneMapped={false} depthWrite={false} /></mesh>
      <pointLight position={[0, 0, gz]} color={hue} intensity={12} distance={24} />
    </group>
  )
}

/* ───────── enemies, weapons, explosions ───────── */
const hideM = (o: Object3D) => { o.position.set(0, -9999, 0); o.scale.setScalar(0.0001); o.updateMatrix() }

/** One instanced family of enemies (solid body + wireframe shell). */
function EnemySet({ kind, cap, color, size, children }: { kind: 'drone' | 'gunship' | 'mine'; cap: number; color: string; size: number; children: ReactNode }) {
  const body = useRef<InstancedMesh>(null)
  const shell = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const b = body.current, s = shell.current
    if (!b || !s) return
    const t = clock.elapsedTime
    let n = 0
    for (const e of transit.enemies) {
      if (e.kind !== kind || n >= cap) continue
      o.position.set(e.px, e.py, e.z)
      o.rotation.set(t * 1.5 + e.ph, t * 2, 0)
      o.scale.setScalar(size)
      o.updateMatrix(); b.setMatrixAt(n, o.matrix)
      const charge = kind === 'mine' ? 0 : Math.max(0, 1 - e.cd / 0.6)
      o.scale.setScalar(size * (1.35 + charge * 0.75))
      o.updateMatrix(); s.setMatrixAt(n, o.matrix)
      n++
    }
    for (let i = n; i < cap; i++) { hideM(o); b.setMatrixAt(i, o.matrix); s.setMatrixAt(i, o.matrix) }
    b.instanceMatrix.needsUpdate = true; s.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, cap]} frustumCulled={false}>{children}<meshStandardMaterial color="#220d16" emissive={color} emissiveIntensity={1.1} metalness={0.7} roughness={0.35} /></instancedMesh>
      <instancedMesh ref={shell} args={[undefined, undefined, cap]} frustumCulled={false}>{children}<meshBasicMaterial color={color} wireframe transparent opacity={0.55} toneMapped={false} /></instancedMesh>
    </>
  )
}

/** The heavy cruiser boss (extreme route). */
function Boss({ color }: { color: string }) {
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    const b = transit.boss
    const o = g.current
    if (!o) return
    o.visible = !!b
    if (!b) return
    o.position.set(b.px, b.py, b.z)
    o.rotation.y = Math.sin(clock.elapsedTime * 0.6) * 0.25
    o.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.08
  })
  return (
    <group ref={g} visible={false}>
      <mesh><boxGeometry args={[9, 1.8, 5]} /><meshStandardMaterial color="#1a1020" metalness={0.8} roughness={0.35} emissive={color} emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 1.4, 0.5]}><boxGeometry args={[3.4, 1.2, 2.4]} /><meshStandardMaterial color="#2a1830" metalness={0.8} roughness={0.35} /></mesh>
      {[-4.4, 4.4].map((x) => <mesh key={x} position={[x, 0, -1.2]}><sphereGeometry args={[1.1, 14, 10]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>)}
      <mesh position={[0, 0.2, -2.6]}><sphereGeometry args={[0.9, 14, 10]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[5.4, 0.12, 8, 56]} /><meshBasicMaterial color={color} transparent opacity={0.6} toneMapped={false} /></mesh>
    </group>
  )
}

const N_MS = 12, N_BT = 30, N_SH = 48, N_PT = 200, N_PK = 6, N_BL = 8
const PCOL = [new Color('#ff8a2b'), new Color('#fff3b0'), new Color('#8b8fa3'), new Color('#aab2c8')]
const PKCOL = { hull: new Color('#4ade80'), ammo: new Color('#ffb347'), rapid: new Color('#38bdf8') }

function Combat({ enemyColor }: { enemyColor: string }) {
  const ms = useRef<InstancedMesh>(null)
  const bt = useRef<InstancedMesh>(null)
  const sh = useRef<InstancedMesh>(null)
  const pt = useRef<InstancedMesh>(null)
  const pk = useRef<InstancedMesh>(null)
  const cores = useRef<(Mesh | null)[]>([])
  const rings = useRef<(Mesh | null)[]>([])
  const lock = useRef<Mesh>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const T = transit
    const t = clock.elapsedTime
    if (ms.current) {
      for (let i = 0; i < N_MS; i++) {
        const m = T.missiles[i]
        if (!m) hideM(o)
        else { o.position.set(m.x, m.y, m.z); o.lookAt(m.x + m.vx, m.y + m.vy, m.z + m.vz); o.scale.setScalar(1); o.updateMatrix() }
        ms.current.setMatrixAt(i, o.matrix)
      }
      ms.current.instanceMatrix.needsUpdate = true
    }
    if (bt.current) {
      for (let i = 0; i < N_BT; i++) {
        const b = T.bolts[i]
        if (!b) hideM(o)
        else { o.position.set(b.x, b.y, b.z); o.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz); o.scale.set(0.8, 0.8, 4.2); o.updateMatrix() }
        bt.current.setMatrixAt(i, o.matrix)
      }
      bt.current.instanceMatrix.needsUpdate = true
    }
    if (sh.current) {
      for (let i = 0; i < N_SH; i++) {
        const s = T.shots[i]
        if (!s) hideM(o)
        else { o.position.set(s.x, s.y, s.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix() }
        sh.current.setMatrixAt(i, o.matrix)
      }
      sh.current.instanceMatrix.needsUpdate = true
    }
    if (pt.current) {
      for (let i = 0; i < N_PT; i++) {
        const p = T.parts[i]
        if (!p) { hideM(o); pt.current.setMatrixAt(i, o.matrix); continue }
        o.position.set(p.x, p.y, p.z)
        o.rotation.set(t * 3 + i, t * 2, 0)
        o.scale.setScalar(Math.max(0.01, p.s * Math.min(1, p.life / 0.5)))
        o.updateMatrix()
        pt.current.setMatrixAt(i, o.matrix)
        pt.current.setColorAt(i, PCOL[p.c])
      }
      pt.current.instanceMatrix.needsUpdate = true
      if (pt.current.instanceColor) pt.current.instanceColor.needsUpdate = true
    }
    if (pk.current) {
      for (let i = 0; i < N_PK; i++) {
        const p = T.pickups[i]
        if (!p) { hideM(o); pk.current.setMatrixAt(i, o.matrix); continue }
        o.position.set(p.x, p.y + Math.sin(t * 4 + i) * 0.3, p.z)
        o.rotation.set(t * 2, t * 3, 0)
        o.scale.setScalar(1)
        o.updateMatrix()
        pk.current.setMatrixAt(i, o.matrix)
        pk.current.setColorAt(i, PKCOL[p.kind])
      }
      pk.current.instanceMatrix.needsUpdate = true
      if (pk.current.instanceColor) pk.current.instanceColor.needsUpdate = true
    }
    const now = performance.now()
    for (let i = 0; i < N_BL; i++) {
      const c = cores.current[i], r = rings.current[i]
      if (!c || !r) continue
      const b = T.blasts[i]
      if (!b) { c.visible = false; r.visible = false; continue }
      const age = (now - b.t0) / 750
      c.visible = age < 1; r.visible = age < 1
      c.position.set(b.x, b.y, b.z); r.position.set(b.x, b.y, b.z)
      c.scale.setScalar(0.4 + Math.min(1, age * 2.5) * b.size * 0.8)
      const flame = c.material as MeshBasicMaterial
      flame.opacity = Math.max(0, 1 - age)
      const heat = Math.max(0, 1 - age * 1.8)
      flame.color.setRGB(1, 0.12 + heat * 0.8, heat * heat * 0.65)
      r.scale.setScalar(0.5 + age * b.size * 2.2)
      ;(r.material as MeshBasicMaterial).opacity = (1 - age) * 0.8
    }
    const l = lock.current
    if (l) {
      const tgt = T.phase === 'launch' ? null : bestTarget()
      l.visible = !!tgt
      if (tgt) { l.position.set(tgt.px, tgt.py, tgt.z); l.rotation.z = t * 2; l.scale.setScalar((tgt.kind === 'boss' ? 5 : 1.6) + Math.sin(t * 8) * 0.12) }
    }
  })
  return (
    <>
      <EnemySet kind="drone" cap={8} color={enemyColor} size={1}><octahedronGeometry args={[0.9, 0]} /></EnemySet>
      <EnemySet kind="gunship" cap={5} color="#ffd166" size={1.45}><icosahedronGeometry args={[1, 0]} /></EnemySet>
      <EnemySet kind="mine" cap={6} color="#ff6b35" size={1.1}><dodecahedronGeometry args={[1, 0]} /></EnemySet>
      <Boss color={enemyColor} />
      <instancedMesh ref={ms} args={[undefined, undefined, N_MS]} frustumCulled={false}>
        <boxGeometry args={[0.2, 0.2, 1.7]} />
        <meshBasicMaterial color="#fff7d6" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bt} args={[undefined, undefined, N_BT]} frustumCulled={false}>
        <sphereGeometry args={[0.32, 8, 8]} />
        <meshBasicMaterial color={enemyColor} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={sh} args={[undefined, undefined, N_SH]} frustumCulled={false}>
        <boxGeometry args={[0.1, 0.1, 2.6]} />
        <meshBasicMaterial color="#fff2a8" transparent opacity={0.95} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={pt} args={[undefined, undefined, N_PT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial transparent opacity={0.9} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={pk} args={[undefined, undefined, N_PK]} frustumCulled={false}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {Array.from({ length: N_BL }, (_, i) => (
        <group key={i}>
          <mesh ref={(el) => { cores.current[i] = el }} visible={false} frustumCulled={false}>
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial color="#ffd27a" transparent opacity={0.9} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh ref={(el) => { rings.current[i] = el }} visible={false} frustumCulled={false}>
            <torusGeometry args={[1, 0.06, 6, 48]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.8} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={lock} visible={false} frustumCulled={false}>
        <torusGeometry args={[1, 0.06, 6, 40]} />
        <meshBasicMaterial color="#7dffb2" toneMapped={false} depthTest={false} transparent opacity={0.95} />
      </mesh>
    </>
  )
}

/** Glowing gate ahead during the final approach: the way into the next world. */
function Gate() {
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    const T = transit
    const o = g.current
    if (!o) return
    const rem = Math.max(0, T.dur - T.t)
    o.visible = T.t > T.dur - 6.5
    o.position.set(0, 0, T.z - rem * T.speed * 0.95 - 7)
    o.rotation.z = clock.elapsedTime * 0.6
    o.scale.setScalar(1 + (1 - Math.min(1, rem / 6)) * 0.4)
  })
  return (
    <group ref={g} visible={false}>
      <mesh><torusGeometry args={[9, 0.5, 12, 72]} /><meshBasicMaterial color={transit.hue} toneMapped={false} /></mesh>
      <mesh><torusGeometry args={[6.4, 0.18, 8, 64]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      <mesh><circleGeometry args={[8.6, 48]} /><meshBasicMaterial color={transit.hue} transparent opacity={0.28} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} depthWrite={false} /></mesh>
    </group>
  )
}

/* ───────── environments ───────── */
const mkRing = (): Made => ({ x: 0, y: 0, sx: 1, sy: 1, sz: 1 })
const mkStrip = (r: () => number): Made => { const a = r() * TAU; return { x: Math.cos(a) * 13.4, y: Math.sin(a) * 13.4, sx: 1, sy: 1, sz: 5 + r() * 5 } }
function Tunnel({ hue }: { hue: string }) {
  return (
    <>
      <Follow>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -200]}><cylinderGeometry args={[14.6, 14.6, 600, 28, 1, true]} /><meshStandardMaterial color="#120a24" metalness={0.9} roughness={0.35} side={BackSide} /></mesh>
      </Follow>
      <Recycle n={22} range={220} seed={1} make={mkRing}><torusGeometry args={[13.2, 0.22, 8, 40]} /><meshBasicMaterial color={hue} toneMapped={false} /></Recycle>
      <Recycle n={70} range={220} seed={2} make={mkStrip}><boxGeometry args={[0.28, 0.28, 1]} /><meshBasicMaterial color="#9ae6ff" toneMapped={false} /></Recycle>
    </>
  )
}

const mkBubble = (r: () => number): Made => { const s = 0.08 + r() * 0.22; return { x: (r() - 0.5) * 34, y: (r() - 0.5) * 20, sx: s, sy: s, sz: s } }
const mkKelp = (r: () => number): Made => { const h = 6 + r() * 12; return { x: (r() > 0.5 ? 1 : -1) * (9 + r() * 18), y: -12 + h / 2, sx: 0.5, sy: h, sz: 0.5 } }
const mkJelly = (r: () => number): Made => { const s = 1 + r() * 1.6; return { x: (r() > 0.5 ? 1 : -1) * (8 + r() * 16), y: -4 + r() * 12, sx: s, sy: s * 0.8, sz: s } }
function Ocean({ hue }: { hue: string }) {
  return (
    <>
      <Backdrop top="#0a6c8a" bottom="#042a3d" />
      <Follow><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -12, -160]}><planeGeometry args={[400, 700]} /><meshStandardMaterial color="#0c3d3f" roughness={1} /></mesh></Follow>
      {[-18, -6, 8, 20].map((x, i) => <Follow key={i} x={x} y={14}><mesh position={[0, 0, -80 - i * 40]} rotation={[0, 0, (i % 2 ? 1 : -1) * 0.18]}><cylinderGeometry args={[0.5, 4.5, 40, 16, 1, true]} /><meshBasicMaterial color="#bff6ff" transparent opacity={0.07} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} /></mesh></Follow>)}
      <Recycle n={90} range={160} seed={3} make={mkBubble} bob={0.5}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#e6fbff" transparent opacity={0.45} toneMapped={false} depthWrite={false} /></Recycle>
      <Recycle n={36} range={200} seed={4} make={mkKelp} bob={0.15}><cylinderGeometry args={[0.6, 1, 1, 6]} /><meshStandardMaterial color="#1f9d5a" emissive="#0a4d2a" emissiveIntensity={0.5} roughness={0.9} /></Recycle>
      <Recycle n={14} range={220} seed={5} make={mkJelly} bob={0.6}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={hue} transparent opacity={0.4} blending={AdditiveBlending} toneMapped={false} depthWrite={false} /></Recycle>
    </>
  )
}

const mkCloud = (r: () => number): Made => ({ x: (r() - 0.5) * 140, y: -26 + r() * 14, sx: 7 + r() * 12, sy: 2 + r() * 3, sz: 7 + r() * 12 })
const mkCityBlock = (r: () => number): Made => { const h = 8 + r() * 26; return { x: (r() > 0.5 ? 1 : -1) * (14 + r() * 60), y: -40 + h / 2, sx: 3 + r() * 5, sy: h, sz: 3 + r() * 5 } }
const mkSideCloud = (r: () => number): Made => ({ x: (r() > 0.5 ? 1 : -1) * (24 + r() * 50), y: -6 + r() * 26, sx: 8 + r() * 12, sy: 3 + r() * 3, sz: 8 + r() * 12 })
function Sky({ hue }: { hue: string }) {
  const bottom = useMemo(() => '#' + new Color(hue).lerp(new Color('#ffd7a8'), 0.55).getHexString(), [hue])
  return (
    <>
      <Backdrop top="#0e1c4d" bottom={bottom} />
      <Follow><mesh position={[60, 22, -760]}><sphereGeometry args={[60, 24, 16]} /><meshBasicMaterial color="#fff1c9" toneMapped={false} fog={false} /></mesh><mesh position={[60, 22, -760]}><sphereGeometry args={[130, 24, 16]} /><meshBasicMaterial color="#ffd089" transparent opacity={0.28} blending={AdditiveBlending} toneMapped={false} fog={false} depthWrite={false} /></mesh></Follow>
      <Recycle n={46} range={260} seed={6} make={mkCloud}><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} /></Recycle>
      <Recycle n={22} range={260} seed={7} make={mkSideCloud}><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} /></Recycle>
      <Recycle n={30} range={300} seed={8} make={mkCityBlock}><boxGeometry /><meshStandardMaterial color="#1b2a55" emissive={hue} emissiveIntensity={0.28} metalness={0.6} roughness={0.5} /></Recycle>
    </>
  )
}

const mkRock = (r: () => number): Made => { const a = r() * TAU; let d = 9 + r() * 30; if (d < 11) d += 6; const s = 0.8 + r() * 3.2; return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.7, sx: s, sy: s * 0.8, sz: s, spin: 0.2 } }
const mkStar = (r: () => number): Made => ({ x: (r() - 0.5) * 80, y: (r() - 0.5) * 50, sx: 1, sy: 1, sz: 4 + r() * 8 })
function Space({ hue }: { hue: string }) {
  return (
    <>
      <Follow><mesh position={[90, -50, -1100]}><sphereGeometry args={[150, 40, 28]} /><meshStandardMaterial color="#3b2a7a" emissive={hue} emissiveIntensity={0.35} roughness={0.9} /></mesh><mesh position={[90, -50, -1100]}><sphereGeometry args={[162, 32, 24]} /><meshBasicMaterial color={hue} transparent opacity={0.16} blending={AdditiveBlending} side={BackSide} toneMapped={false} fog={false} depthWrite={false} /></mesh></Follow>
      <Recycle n={55} range={300} seed={9} make={mkRock}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#5b6078" roughness={1} flatShading emissive="#12142a" emissiveIntensity={0.4} /></Recycle>
      <Recycle n={120} range={170} seed={10} make={mkStar}><boxGeometry args={[0.04, 0.04, 1]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></Recycle>
    </>
  )
}

const mkLaneLine = (r: () => number): Made => ({ x: [-4.5, 0, 4.5][(r() * 3) | 0], y: -2.55, sx: 1, sy: 1, sz: 1 })
const mkCanyon = (r: () => number): Made => { const h = 10 + r() * 28; return { x: (r() > 0.5 ? 1 : -1) * (15 + r() * 22), y: -3 + h / 2, sx: 5 + r() * 9, sy: h, sz: 5 + r() * 9, spin: 0 } }
const mkDust = (r: () => number): Made => { const s = 0.15 + r() * 0.4; return { x: (r() - 0.5) * 50, y: -2 + r() * 8, sx: s, sy: s, sz: s } }
function Land({ hue }: { hue: string }) {
  return (
    <>
      <Backdrop top="#2a1040" bottom="#ff9a5c" />
      <Follow><mesh position={[-40, 14, -820]}><sphereGeometry args={[70, 24, 16]} /><meshBasicMaterial color="#ffd9a0" toneMapped={false} fog={false} /></mesh></Follow>
      <Follow><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3, -200]}><planeGeometry args={[420, 760]} /><meshStandardMaterial color="#4a2a2f" roughness={1} metalness={0.1} /></mesh></Follow>
      <Recycle n={40} range={160} seed={11} make={mkLaneLine}><boxGeometry args={[0.18, 0.05, 6]} /><meshBasicMaterial color={hue} toneMapped={false} /></Recycle>
      <Recycle n={34} range={300} seed={12} make={mkCanyon}><boxGeometry /><meshStandardMaterial color="#7a3f38" roughness={1} flatShading emissive="#2a0f10" emissiveIntensity={0.35} /></Recycle>
      <Recycle n={50} range={180} seed={13} make={mkDust} bob={0.4}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color="#ffcf9a" transparent opacity={0.3} depthWrite={false} /></Recycle>
    </>
  )
}

/** The whole flight. Mounted once in the game Scene; renders nothing unless a flight is active. */
export default function TransitScene() {
  const on = useStore((s) => s.transitOn)
  useEffect(() => () => { if (transit.active) abortTransit() }, [])
  if (!on) return null
  const theme = transit.theme
  const cfg = THEMES[theme]
  const fog: [string, number, number] = theme === 'space' ? [cfg.fog, 120, 520] : theme === 'land' ? [cfg.fog, 40, 230] : theme === 'sky' ? [cfg.fog, 60, 300] : theme === 'ocean' ? [cfg.fog, 8, 150] : [cfg.fog, 30, 190]
  return (
    <>
      <fog attach="fog" args={fog} />
      <Rig />
      <group position={[0, ORIGIN_Y, 0]}>
        <ambientLight intensity={theme === 'sky' ? 0.9 : 0.55} color={theme === 'ocean' ? '#a5f3fc' : '#c7d2fe'} />
        <directionalLight position={[12, 30, 20]} intensity={1.3} color={theme === 'sky' ? '#fff1c9' : '#bcd9ff'} />
        {theme === 'tunnel' && <Tunnel hue={transit.hue} />}
        {theme === 'ocean' && <Ocean hue={transit.hue} />}
        {theme === 'land' && <Land hue={transit.hue} />}
        {theme === 'sky' && <Sky hue={transit.hue} />}
        {theme === 'space' && <Space hue={transit.hue} />}
        <Ship theme={theme} />
        <Combat enemyColor={cfg.enemy} />
        <Gate />
      </group>
    </>
  )
}
