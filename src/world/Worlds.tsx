import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Sparkles, Stars } from '@react-three/drei'
import { AdditiveBlending, Color, DoubleSide, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { useStore } from '../state/store'
import BuoyRun from './BuoyRun'
import WorldFX, { OrbBeacon } from './WorldFX'
import { isUnlocked, orbs, portals, returnPos, stones, unlockHint, worlds, WR, type WorldDef } from './universe'

const TAU = Math.PI * 2
function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
type Place = (o: Object3D, r: () => number, i: number) => void

function Inst({ n, seed, place, children }: { n: number; seed: number; place: Place; children: ReactNode }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current!
    const o = new Object3D()
    const r = rng(seed)
    for (let i = 0; i < n; i++) { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, r, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  }, [n, seed, place])
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>{children}</instancedMesh>
}

// ---------- Cyberpunk ----------
const tw = (r: () => number) => { const a = r() * TAU; const d = 34 + r() * 10; const h = 8 + r() * r() * 42; return { a, d, h, w: 3 + r() * 4, l: 3 + r() * 4 } }
const cyberTower: Place = (o, r) => { const t = tw(r); o.position.set(Math.cos(t.a) * t.d, t.h / 2, Math.sin(t.a) * t.d); o.scale.set(t.w, t.h, t.l) }
const cyberNeon: Place = (o, r) => { const t = tw(r); o.position.set(Math.cos(t.a) * t.d, t.h * 0.82, Math.sin(t.a) * t.d); o.scale.set(t.w + 0.25, 0.35, t.l + 0.25) }
function Cyber({ w }: { w: WorldDef }) {
  const cars = useRef<Group>(null)
  useFrame((_, dt) => { if (cars.current) cars.current.rotation.y += dt * 0.35 })
  return (
    <>
      <Inst n={70} seed={11} place={cyberTower}><boxGeometry /><meshStandardMaterial color="#0c0620" metalness={0.8} roughness={0.3} /></Inst>
      <Inst n={70} seed={11} place={cyberNeon}><boxGeometry /><meshBasicMaterial color={w.color} /></Inst>
      <mesh position={[0, 20, 0]}><cylinderGeometry args={[2.6, 3.4, 40, 6]} /><meshStandardMaterial color="#12082a" metalness={0.9} roughness={0.2} emissive={w.color} emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 41, 0]}><octahedronGeometry args={[2.4]} /><meshBasicMaterial color={w.accent} /></mesh>
      {[10, 22, 34].map((r) => <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><ringGeometry args={[r, r + 0.25, 96]} /><meshBasicMaterial color={r === 22 ? w.accent : w.color} /></mesh>)}
      <group ref={cars}>
        {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[Math.cos((i / 10) * TAU) * (26 + (i % 3) * 5), 9 + (i % 4) * 3, Math.sin((i / 10) * TAU) * (26 + (i % 3) * 5)]} rotation={[0, -(i / 10) * TAU, 0]}><boxGeometry args={[2.4, 0.5, 1]} /><meshBasicMaterial color={i % 2 ? w.accent : w.color} /></mesh>)}
      </group>
      <Sparkles count={120} scale={[80, 30, 80]} position={[0, 15, 0]} size={3} speed={1.2} color={w.accent} />
    </>
  )
}

// ---------- Nature ----------
const pine: Place = (o, r) => { const a = r() * TAU; const d = 28 + r() * 15; const h = 4 + r() * 6; o.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); o.scale.set(1.6 + r(), h, 1.6 + r()) }
const peak: Place = (o, r) => { const a = r() * TAU; const d = 62 + r() * 40; const h = 30 + r() * 45; const rad = 14 + r() * 12; o.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); o.scale.set(rad, h, rad) }
function Nature({ w }: { w: WorldDef }) {
  return (
    <>
      <Inst n={130} seed={5} place={pine}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial color="#1f6b3a" roughness={0.9} emissive="#0b3a1e" emissiveIntensity={0.4} /></Inst>
      <Inst n={16} seed={9} place={peak}><coneGeometry args={[1, 1, 6]} /><meshStandardMaterial color="#3a5a4a" roughness={1} emissive="#143324" emissiveIntensity={0.5} /></Inst>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}><circleGeometry args={[9, 48]} /><meshStandardMaterial color="#38bdf8" emissive="#0b5d8a" emissiveIntensity={0.9} transparent opacity={0.8} metalness={0.9} roughness={0.1} /></mesh>
      <mesh position={[0, 20, -50]}><boxGeometry args={[7, 40, 1.2]} /><meshBasicMaterial color="#bae6fd" transparent opacity={0.7} /></mesh>
      <Sparkles count={40} scale={[10, 40, 4]} position={[0, 20, -49]} size={4} speed={3} color="#e0f2fe" />
      <Sparkles count={90} scale={[80, 12, 80]} position={[0, 5, 0]} size={5} speed={0.5} color={w.accent} />
      <mesh position={[0, 3, 0]}><sphereGeometry args={[2.6, 24, 16]} /><meshStandardMaterial color="#14532d" emissive={w.color} emissiveIntensity={0.5} /></mesh>
    </>
  )
}

// ---------- Innovation ----------
function Innov({ w }: { w: WorldDef }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => { const c = g.current; if (!c) return; c.children[0].rotation.x += dt * 0.7; c.children[1].rotation.y += dt * 0.5; c.children[2].rotation.z += dt * 0.9 })
  const pillars = useMemo(() => Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * 14, Math.sin((i / 10) * TAU) * 14] as const), [])
  return (
    <>
      <group ref={g} position={[0, 8, 0]}>
        {[5.5, 4.4, 3.3].map((r, i) => <mesh key={i}><torusGeometry args={[r, 0.18, 12, 80]} /><meshBasicMaterial color={i === 1 ? w.accent : w.color} /></mesh>)}
      </group>
      <mesh position={[0, 8, 0]}><icosahedronGeometry args={[1.6, 1]} /><meshBasicMaterial color={w.accent} /></mesh>
      <mesh position={[0, 3.5, 0]}><cylinderGeometry args={[1.2, 3, 7, 12]} /><meshStandardMaterial color="#0f2a44" metalness={0.9} roughness={0.2} /></mesh>
      {pillars.map(([x, z], i) => <mesh key={i} position={[x, 3.5, z]}><cylinderGeometry args={[0.5, 0.5, 7, 12]} /><meshBasicMaterial color={w.color} transparent opacity={0.35} /></mesh>)}
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[Math.cos((i / 6) * TAU + 0.5) * 38, 1.2, Math.sin((i / 6) * TAU + 0.5) * 38]}><boxGeometry args={[8, 2.4, 3]} /><meshStandardMaterial color="#12324f" metalness={0.8} roughness={0.3} emissive={w.color} emissiveIntensity={0.2} /></mesh>)}
      <Sparkles count={80} scale={[70, 20, 70]} position={[0, 10, 0]} size={2.5} speed={0.8} color={w.color} />
    </>
  )
}

// ---------- Creative ----------
const stair: Place = (o, _r, i) => { const a = i * 0.42; o.position.set(Math.cos(a) * 11, 0.5 + i * 0.5, Math.sin(a) * 11); o.rotation.set(0, -a, 0); o.scale.set(5, 0.4, 1.8) }
function Creative({ w }: { w: WorldDef }) {
  const mats = useRef<MeshStandardMaterial[]>([])
  const grp = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    mats.current.forEach((m, i) => m && m.color.setHSL((t * 0.05 + i * 0.11) % 1, 0.8, 0.6))
    grp.current?.children.forEach((c, i) => { c.rotation.x += dt * (0.2 + i * 0.03); c.rotation.y += dt * 0.3 })
  })
  return (
    <>
      <group ref={grp}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * TAU
          return <mesh key={i} position={[Math.cos(a) * 38, 8 + (i % 3) * 7, Math.sin(a) * 38]} scale={1 + (i % 3) * 0.5}><torusKnotGeometry args={[2, 0.55, 90, 12, 2 + (i % 3), 3]} /><meshStandardMaterial ref={(m) => { if (m) mats.current[i] = m }} emissiveIntensity={0.5} metalness={0.5} roughness={0.25} emissive={w.color} /></mesh>
        })}
      </group>
      <Inst n={34} seed={3} place={stair}><boxGeometry /><meshStandardMaterial color="#3b1a66" emissive={w.accent} emissiveIntensity={0.55} metalness={0.6} roughness={0.3} /></Inst>
      <mesh position={[0, 20, 0]} rotation={[0.5, 0, 0.4]}><torusGeometry args={[6, 0.4, 12, 64]} /><meshBasicMaterial color={w.color} /></mesh>
      <mesh position={[0, 20, 0]} rotation={[-0.5, 0, -0.4]}><torusGeometry args={[4.5, 0.3, 12, 64]} /><meshBasicMaterial color={w.accent} /></mesh>
      <Sparkles count={140} scale={[80, 40, 80]} position={[0, 18, 0]} size={4} speed={0.7} color={w.accent} />
    </>
  )
}

// ---------- Space ----------
const rock: Place = (o, r) => { const a = r() * TAU; const d = 50 + r() * 60; const s = 0.6 + r() * 3; o.position.set(Math.cos(a) * d, r() * 40 - 6, Math.sin(a) * d); o.rotation.set(r() * 3, r() * 3, 0); o.scale.set(s, s, s) }
function Space({ w }: { w: WorldDef }) {
  const st = useRef<Group>(null)
  const roid = useRef<Group>(null)
  useFrame((_, dt) => { if (st.current) st.current.rotation.y += dt * 0.25; if (roid.current) roid.current.rotation.y += dt * 0.01 })
  const planets: [number, number, number, number, string][] = [[-90, 40, -80, 22, '#fb7185'], [110, 55, -40, 30, '#38bdf8'], [60, 25, 120, 14, '#fbbf24'], [-120, 70, 60, 36, '#34d399']]
  return (
    <>
      <Stars radius={300} depth={80} count={3500} factor={6} saturation={0} fade speed={0.5} />
      {planets.map(([x, y, z, r, c], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 40, 28]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.25} roughness={0.8} /></mesh>)}
      <group ref={st} position={[0, 24, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[30, 1.4, 12, 100]} /><meshStandardMaterial color="#1a2036" metalness={0.9} roughness={0.25} emissive={w.accent} emissiveIntensity={0.2} /></mesh>
        {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos((i / 8) * TAU) * 30, 0, Math.sin((i / 8) * TAU) * 30]}><boxGeometry args={[3, 3, 3]} /><meshBasicMaterial color={i % 2 ? w.color : w.accent} /></mesh>)}
      </group>
      <group ref={roid}><Inst n={90} seed={21} place={rock}><dodecahedronGeometry /><meshStandardMaterial color="#4a4f66" roughness={1} flatShading /></Inst></group>
      <mesh position={[0, 12, 0]}><cylinderGeometry args={[0.9, 2.2, 24, 8]} /><meshStandardMaterial color="#1a2036" metalness={0.9} roughness={0.2} emissive={w.color} emissiveIntensity={0.4} /></mesh>
      <mesh position={[0, 25, 0]}><sphereGeometry args={[1.6, 20, 16]} /><meshBasicMaterial color={w.accent} /></mesh>
    </>
  )
}

function Tidal({w}:{w:WorldDef}) {
  const rotors=useRef<(Group|null)[]>([])
  useFrame((_,dt)=>{for(const r of rotors.current) if(r) r.rotation.z+=dt*.9})
  return <>
    <BuoyRun/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-1,0]}><circleGeometry args={[130,64]}/><meshStandardMaterial color="#187489" metalness={.54} roughness={.26}/></mesh>
    {Array.from({length:8},(_,i)=>{
      const a=i*TAU/8
      return <group key={i} position={[Math.cos(a)*52,0,Math.sin(a)*52]}>
        <mesh position={[0,6,0]}><cylinderGeometry args={[.35,.9,13,8]}/><meshStandardMaterial color="#b4d8dc"/></mesh>
        <group ref={el=>{rotors.current[i]=el}} position={[0,12,1]}>
          {[0,1,2].map(b=><group key={b} rotation={[0,0,b*TAU/3]}><mesh position={[0,3,0]} scale={[.45,3,.18]}><octahedronGeometry/><meshStandardMaterial color="#e6eee7"/></mesh></group>)}
        </group>
      </group>
    })}
    <mesh position={[0,6,0]}><cylinderGeometry args={[2,3,12,10]}/><meshStandardMaterial color="#315363"/></mesh>
    <mesh position={[0,13,0]}><icosahedronGeometry args={[3,1]}/><meshBasicMaterial color={w.accent} wireframe/></mesh>
  </>
}
const scenes = [Cyber, Nature, Innov, Creative, Space, Tidal]

function Orb({ id, x, y, z, secret, color }: { id: string; x: number; y: number; z: number; secret: boolean; color: string }) {
  const done = useStore((s) => s.orbs.includes(id))
  const m = useRef<Mesh>(null)
  useFrame(({ clock }) => { const o = m.current; if (!o) return; o.rotation.y = clock.elapsedTime * 1.6; o.position.y = y + Math.sin(clock.elapsedTime * 2 + x) * 0.25 })
  if (done) return null
  return (
    <group position={[x, 0, z]}>
      <mesh ref={m} position={[0, y, 0]} scale={secret ? 1.5 : 1}><octahedronGeometry args={[0.55]} /><meshBasicMaterial color={secret ? '#ffffff' : color} /></mesh>
      {/* glow halo instead of a real light (a light that unmounts on pickup makes the whole scene recompile = freeze) */}
      <mesh position={[0, y, 0]} scale={secret ? 3.4 : 2.4}><sphereGeometry args={[0.6, 12, 10]} /><meshBasicMaterial color={secret ? '#ffffff' : color} transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <Sparkles count={secret ? 14 : 6} scale={[2.4, 2.4, 2.4]} position={[0, y, 0]} size={3} speed={0.8} color={secret ? '#ffffff' : color} />
      <OrbBeacon color={color} secret={secret} />
    </group>
  )
}

export function PortalRing({ x, z, color, locked, label, sub }: { x: number; z: number; color: string; locked: boolean; label: string; sub?: string }) {
  const ring = useRef<Group>(null)
  useFrame((_, dt) => { if (ring.current) ring.current.rotation.z += dt * (locked ? 0.15 : 1.2) })
  const c = locked ? '#5b6475' : color
  return (
    <group position={[x, 0, z]}>
      <group ref={ring} position={[0, 2.4, 0]}>
        <mesh><torusGeometry args={[2.1, 0.14, 12, 64]} /><meshBasicMaterial color={c} /></mesh>
        <mesh><torusGeometry args={[1.6, 0.05, 8, 64]} /><meshBasicMaterial color={c} transparent opacity={0.6} /></mesh>
      </group>
      <mesh position={[0, 2.4, 0]}><circleGeometry args={[2, 40]} /><meshBasicMaterial color={c} transparent opacity={locked ? 0.06 : 0.22} side={DoubleSide} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}><ringGeometry args={[1.6, 2.4, 48]} /><meshBasicMaterial color={c} transparent opacity={0.5} /></mesh>
      {!locked && <Sparkles count={24} scale={[3, 5, 3]} position={[0, 2.4, 0]} size={3} speed={1.5} color={c} />}
      <Html center position={[0, 5.4, 0]} distanceFactor={16} zIndexRange={[5, 0]}>
        <div className={`wlabel ${locked ? 'locked' : ''}`} style={{ borderColor: c }}><b>{locked ? '🔒 ' : ''}{label}</b>{sub && <small>{sub}</small>}</div>
      </Html>
    </group>
  )
}

/** Portals standing in the Nexus: always rendered. */
export function NexusPortals() {
  const collected = useStore((s) => s.collected)
  const orbList = useStore((s) => s.orbs)
  return (
    <>
      {portals.map((p) => {
        const w = worlds[p.world]
        return <PortalRing key={w.id} x={p.x} z={p.z} color={w.color} locked={!isUnlocked(p.world, orbList, collected.length)} label={w.name} sub={isUnlocked(p.world, orbList, collected.length) ? w.sub : unlockHint(p.world)} />
      })}
    </>
  )
}

/** Only the world the player is in is mounted (keeps the frame rate high). */
export default function Worlds() {
  const wi = useStore((s) => s.world)
  if (wi === null) return null
  const w = worlds[wi]
  const Scn = scenes[wi]
  const [rx, rz] = returnPos(wi)
  return (
    <>
      <group position={[w.cx, 0, w.cz]}>
        <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[WR, WR + 0.8, 0.5, 72]} /><meshStandardMaterial color={w.ground} metalness={0.5} roughness={0.45} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[WR - 0.7, WR - 0.3, 96]} /><meshBasicMaterial color={w.color} /></mesh>
        <pointLight position={[0, 14, 0]} color={w.color} intensity={80} distance={110} />
        <Scn w={w} />
        <WorldFX wi={wi} w={w} />
        {stones.filter((s) => s.world === wi).map((s, i) => (
          <mesh key={i} position={[s.lx, s.h / 2, s.lz]}><cylinderGeometry args={[s.r, s.r, s.h, 20]} /><meshStandardMaterial color={w.ground} emissive={w.accent} emissiveIntensity={0.5} metalness={0.6} roughness={0.3} /></mesh>
        ))}
      </group>
      {orbs.filter((o) => o.world === wi).map((o) => <Orb key={o.id} id={o.id} x={o.x} y={o.y} z={o.z} secret={o.secret} color={w.color} />)}
      <PortalRing x={rx} z={rz} color={w.accent} locked={false} label="Return to Nexus" />
    </>
  )
}
void Color
