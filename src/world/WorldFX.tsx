import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import { AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, RepeatWrapping, SRGBColorSpace } from 'three'
import { useStore } from '../state/store'
import { WR, type WorldDef } from './universe'
import { demoSpots } from './demos'

/**
 * Realism + atmosphere layer for the five worlds. Everything is procedural (canvas textures, shaders,
 * instancing) so it works offline and stays light. Counts are halved on touch devices.
 */
const TAU = Math.PI * 2
function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
type Place = (o: Object3D, r: () => number, i: number) => void

function Inst({ n, seed, place, children }: { n: number; seed: number; place: Place; children: ReactNode }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new Object3D()
    const r = rng(seed)
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, r, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  }, [n, seed, place])
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>{children}</instancedMesh>
}

/* ───────── ground detail: a procedural surface texture per world (cracks, grass, circuits, swirls, craters) ───────── */
function groundTexture(kind: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  const r = rng(100 + kind)
  if (kind === 0) { // wet asphalt: cracks + specks
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.06})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2) }
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.2
    for (let i = 0; i < 30; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y) } g.stroke() }
  } else if (kind === 1) { // grass and soil flecks
    for (let i = 0; i < 3200; i++) { g.fillStyle = `rgba(${(40 + r() * 60) | 0},${(110 + r() * 100) | 0},${(50 + r() * 40) | 0},${0.12 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 3 + r() * 6) }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${(90 + r() * 40) | 0},${(70 + r() * 30) | 0},50,${0.18 + r() * 0.2})`; g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 3, 0, TAU); g.fill() }
  } else if (kind === 2) { // circuit traces
    g.strokeStyle = 'rgba(120,200,255,0.22)'; g.fillStyle = 'rgba(160,225,255,0.5)'; g.lineWidth = 1.5
    for (let i = 0; i < 70; i++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (r() > 0.5) x += (r() - 0.5) * 140; else y += (r() - 0.5) * 140; g.lineTo(x, y) } g.stroke(); g.fillRect(x - 2, y - 2, 4, 4) }
  } else if (kind === 3) { // soft colour swirls
    for (let i = 0; i < 40; i++) { const x = r() * 512, y = r() * 512, rad = 30 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `hsla(${(r() * 360) | 0},80%,65%,0.18)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
  } else { // regolith craters
    for (let i = 0; i < 70; i++) { const x = r() * 512, y = r() * 512, rad = 6 + r() * 38; const gr = g.createRadialGradient(x, y, rad * 0.2, x, y, rad); gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(0.85, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0.1)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill() }
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 1, 1) }
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(4, 4)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}
function Ground({ kind }: { kind: number }) {
  const tex = useMemo(() => groundTexture(kind), [kind])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
      <circleGeometry args={[WR - 0.4, 72]} />
      <meshBasicMaterial map={tex} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/* ───────── reusable effects ───────── */
/** Falling rain streaks. */
function Rain({ n, color, spread = 100, height = 42 }: { n: number; color: string; spread?: number; height?: number }) {
  const ref = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const seeds = useMemo(() => { const r = rng(77); return Array.from({ length: n }, () => ({ x: (r() - 0.5) * spread, z: (r() - 0.5) * spread, y: r() * height, s: 30 + r() * 20 })) }, [n, spread, height])
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    for (let i = 0; i < n; i++) {
      const s = seeds[i]
      s.y -= s.s * Math.min(dt, 0.05)
      if (s.y < 0) s.y += height
      o.position.set(s.x, s.y, s.z)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
      <boxGeometry args={[0.025, 0.9, 0.025]} />
      <meshBasicMaterial color={color} transparent opacity={0.42} toneMapped={false} depthWrite={false} />
    </instancedMesh>
  )
}

/** Soft additive light shaft (god-ray / searchlight / beacon). */
function Shaft({ position, rotation = [0, 0, 0], color, h = 60, r0 = 0.4, r1 = 6, opacity = 0.09 }: { position: [number, number, number]; rotation?: [number, number, number]; color: string; h?: number; r0?: number; r1?: number; opacity?: number }) {
  return (
    <mesh position={position} rotation={rotation} renderOrder={5}>
      <cylinderGeometry args={[r0, r1, h, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Glowing holographic billboard with text. */
function Billboard({ text, color, position, rotY, w = 14, h = 6 }: { text: string; color: string; position: [number, number, number]; rotY: number; w?: number; h?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = 'rgba(6,2,22,0.88)'; g.fillRect(0, 0, 512, 256)
    g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(8, 8, 496, 240)
    g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 26
    g.font = '700 82px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, 256, 132)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
  }, [text, color])
  const m = useRef<Mesh>(null)
  useFrame(({ clock }) => { if (m.current) m.current.position.y = position[1] + Math.sin(clock.elapsedTime * 0.8 + position[0]) * 0.5 })
  return (
    <mesh ref={m} position={position} rotation={[0, rotY, 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} side={DoubleSide} />
    </mesh>
  )
}

/** Expanding ripple / scan ring that loops. */
function PulseRing({ color, y = 0.08, max = 40, period = 4, flat = true }: { color: string; y?: number; max?: number; period?: number; flat?: boolean }) {
  const m = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const o = m.current
    if (!o) return
    const p = (clock.elapsedTime % period) / period
    o.scale.setScalar(1 + p * max)
    ;(o.material as MeshBasicMaterial).opacity = (1 - p) * 0.55
  })
  return (
    <mesh ref={m} position={[0, y, 0]} rotation={flat ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}>
      <torusGeometry args={[1, 0.035, 8, 96]} />
      <meshBasicMaterial color={color} transparent opacity={0.5} toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

/** Waving aurora ribbon (shader). */
const AURORA_V = /* glsl */ `varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x*0.05 + uTime*0.5)*6.0; p.y += sin(p.x*0.11 + uTime*0.7)*2.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`
const AURORA_F = /* glsl */ `varying vec2 vUv; uniform float uTime; uniform vec3 uA; uniform vec3 uB;
void main(){ float w = sin(vUv.x*9.0 + uTime*0.6)*0.5+0.5; float w2 = sin(vUv.x*3.0 - uTime*0.35)*0.5+0.5; float band = smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.35,vUv.y); gl_FragColor = vec4(mix(uA,uB,w2), band*(0.18+0.4*w)); }`
function Aurora({ position, rotY, a, b, w = 160, h = 40 }: { position: [number, number, number]; rotY: number; a: string; b: string; w?: number; h?: number }) {
  const uni = useMemo(() => {
    return { uTime: { value: 0 }, uA: { value: new Color(a) }, uB: { value: new Color(b) } }
  }, [a, b])
  useFrame(({ clock }) => { uni.uTime.value = clock.elapsedTime })
  return (
    <mesh position={position} rotation={[0, rotY, 0]} renderOrder={4}>
      <planeGeometry args={[w, h, 48, 1]} />
      <shaderMaterial uniforms={uni} vertexShader={AURORA_V} fragmentShader={AURORA_F} transparent blending={AdditiveBlending} side={DoubleSide} depthWrite={false} fog={false} />
    </mesh>
  )
}

/** Comets streaking across the sky. */
function Comets({ n = 4, color }: { n?: number; color: string }) {
  const refs = useRef<(Mesh | null)[]>([])
  const seeds = useMemo(() => { const r = rng(5); return Array.from({ length: n }, () => ({ a: r() * TAU, y: 30 + r() * 50, v: 30 + r() * 30, t: r() * 8 })) }, [n])
  useFrame((_, dt) => {
    seeds.forEach((s, i) => {
      const m = refs.current[i]
      if (!m) return
      s.t += dt * (0.4 + s.v / 80)
      const p = s.t % 8 / 8
      const rad = 140 - p * 280
      m.position.set(Math.cos(s.a) * rad, s.y - p * 12, Math.sin(s.a) * rad)
      m.rotation.y = -s.a + Math.PI / 2
      ;(m.material as MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.9
    })
  })
  return (
    <>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }}>
          <boxGeometry args={[0.18, 0.18, 18]} />
          <meshBasicMaterial color={color} transparent opacity={0} blending={AdditiveBlending} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

/* ───────── per-world layers ───────── */
function CyberFX({ w, k }: { w: WorldDef; k: number }) {
  const sweep = useRef<Group>(null)
  useFrame((_, dt) => { if (sweep.current) sweep.current.rotation.y += dt * 0.45 })
  return (
    <>
      <Rain n={Math.round(420 * k)} color="#9fd8ff" />
      {/* wet street lines + neon grid glow */}
      {[14, 28].map((r) => <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}><ringGeometry args={[r, r + 0.12, 96]} /><meshBasicMaterial color={w.accent} transparent opacity={0.55} toneMapped={false} /></mesh>)}
      <PulseRing color={w.color} max={42} period={3.6} />
      {/* holographic billboards between the towers */}
      {([['AI / ML', 0.2], ['OPENCV', 1.5], ['YOLOv8', 2.8], ['PYTHON', 4.2], ['C++', 5.4]] as const).map(([t, a], i) => (
        <Billboard key={t} text={t} color={i % 2 ? w.accent : w.color} position={[Math.cos(a) * 31, 14 + (i % 3) * 4, Math.sin(a) * 31]} rotY={-a + Math.PI / 2} />
      ))}
      {/* sweeping searchlights from the central tower */}
      <group ref={sweep} position={[0, 40, 0]}>
        <Shaft position={[18, -4, 0]} rotation={[0, 0, -1.25]} color={w.accent} h={64} r0={0.3} r1={5} opacity={0.12} />
        <Shaft position={[-18, -4, 0]} rotation={[0, 0, 1.25]} color={w.color} h={64} r0={0.3} r1={5} opacity={0.12} />
      </group>
      <Sparkles count={Math.round(60 * k)} scale={[70, 6, 70]} position={[0, 2, 0]} size={7} speed={0.3} opacity={0.35} color="#c4b5fd" />
    </>
  )
}

function NatureFX({ w, k }: { w: WorldDef; k: number }) {
  const trunk: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 28 + r() * 15; o.position.set(Math.cos(a) * d, 0.9, Math.sin(a) * d); o.scale.set(0.34, 1.8, 0.34) }, [])
  const rocks: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 8 + r() * 34; const s = 0.4 + r() * 1.3; o.position.set(Math.cos(a) * d, s * 0.35, Math.sin(a) * d); o.scale.set(s * (0.8 + r() * 0.6), s * 0.7, s); o.rotation.set(r() * 3, r() * 3, r() * 3) }, [])
  const grass: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 5 + r() * 38; const h = 0.5 + r() * 0.8; o.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); o.scale.set(0.16, h, 0.16); o.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4) }, [])
  return (
    <>
      <Inst n={130} seed={5} place={trunk}><cylinderGeometry args={[1, 1.3, 1, 6]} /><meshStandardMaterial color="#4a3320" roughness={1} /></Inst>
      <Inst n={Math.round(55 * k)} seed={31} place={rocks}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#6b7280" roughness={1} flatShading emissive="#111827" emissiveIntensity={0.3} /></Inst>
      <Inst n={Math.round(900 * k)} seed={41} place={grass}><coneGeometry args={[1, 1, 3]} /><meshStandardMaterial color="#4ade80" roughness={1} emissive="#14532d" emissiveIntensity={0.55} /></Inst>
      {/* sun beams through the canopy */}
      {[[-18, 26, 8], [14, 26, -14], [26, 26, 18], [-6, 26, -26]].map(([x, y, z], i) => <Shaft key={i} position={[x, y, z]} rotation={[0.15, 0, 0.28]} color="#fde68a" h={58} r0={0.8} r1={5.5} opacity={0.075} />)}
      {/* pond ripples */}
      <PulseRing color="#bae6fd" y={0.12} max={8} period={3} />
      <PulseRing color="#e0f2fe" y={0.12} max={8} period={3} />
      {/* fireflies */}
      <Sparkles count={Math.round(140 * k)} scale={[76, 9, 76]} position={[0, 4.5, 0]} size={6} speed={0.35} opacity={0.9} color="#fde68a" />
      <Sparkles count={Math.round(50 * k)} scale={[70, 30, 70]} position={[0, 16, 0]} size={3} speed={0.2} opacity={0.35} color={w.accent} />
    </>
  )
}


/** Demo Theatre: holo-screen stations for the virtual project demos (Innovation world). */
function DemoTheatre({ w }: { w: WorldDef }) {
  const ring = useRef<Group>(null)
  useFrame(({ clock }) => { if (ring.current) ring.current.rotation.y = clock.elapsedTime * 0.4 })
  return (
    <>
      <Billboard text="DEMO THEATRE" color={w.accent} position={[0, 17, 22]} rotY={0} w={20} h={5} />
      {demoSpots.map((d, i) => (
        <group key={d.id} position={[d.lx, 0, d.lz]} rotation={[0, d.rot, 0]}>
          <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.5, 1.9, 1, 20]} /><meshStandardMaterial color="#0b2038" metalness={0.8} roughness={0.3} emissive={w.color} emissiveIntensity={0.5} /></mesh>
          <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.9, 1.45, 32]} /><meshBasicMaterial color={w.accent} toneMapped={false} /></mesh>
          <Billboard text={d.sign} color={i % 2 ? w.accent : w.color} position={[0, 5, 0]} rotY={0} w={7.5} h={3.7} />
          <Shaft position={[0, 6, 0]} color={w.accent} h={12} r0={0.2} r1={1.6} opacity={0.14} />
          <group ref={i === 0 ? ring : undefined} position={[0, 2.2, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.2, 0.03, 6, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} toneMapped={false} /></mesh>
          </group>
        </group>
      ))}
    </>
  )
}

function InnovFX({ w, k }: { w: WorldDef; k: number }) {
  const cubes = useRef<Group>(null)
  useFrame((_, dt) => { if (cubes.current) cubes.current.rotation.y += dt * 0.12 })
  const racks: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 30 + r() * 12; const h = 3 + r() * 14; o.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); o.scale.set(1.3, h, 1.3) }, [])
  const holo: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 12 + r() * 22; const s = 0.7 + r() * 1.5; o.position.set(Math.cos(a) * d, 4 + r() * 18, Math.sin(a) * d); o.scale.set(s, s, s); o.rotation.set(r() * 3, r() * 3, 0) }, [])
  return (
    <>
      <Inst n={Math.round(60 * k)} seed={61} place={racks}><boxGeometry /><meshStandardMaterial color="#0b2038" metalness={0.85} roughness={0.3} emissive={w.color} emissiveIntensity={0.35} /></Inst>
      <group ref={cubes}>
        <Inst n={Math.round(36 * k)} seed={62} place={holo}><boxGeometry /><meshBasicMaterial color={w.accent} wireframe transparent opacity={0.55} toneMapped={false} /></Inst>
      </group>
      {/* data scan rings sweeping the floor */}
      <PulseRing color={w.color} max={44} period={4.5} />
      <PulseRing color={w.accent} max={44} period={4.5} />
      <Shaft position={[0, 25, 0]} color={w.color} h={50} r0={0.5} r1={2.2} opacity={0.14} />
      <DemoTheatre w={w} />
      <Sparkles count={Math.round(70 * k)} scale={[70, 24, 70]} position={[0, 12, 0]} size={3} speed={0.6} opacity={0.6} color="#e0f2fe" />
    </>
  )
}

function CreativeFX({ w, k }: { w: WorldDef; k: number }) {
  const isl = useRef<Group>(null)
  useFrame((_, dt) => { if (isl.current) isl.current.rotation.y += dt * 0.03 })
  const islands: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 48 + r() * 30; const s = 3 + r() * 4; o.position.set(Math.cos(a) * d, 12 + r() * 28, Math.sin(a) * d); o.scale.set(s, s * 1.5, s); o.rotation.set(Math.PI, 0, 0) }, [])
  const tops: Place = useMemo(() => (o, r) => { const a = r() * TAU; const d = 48 + r() * 30; const s = 3 + r() * 4; o.position.set(Math.cos(a) * d, 12 + r() * 28 + 0.05, Math.sin(a) * d); o.scale.set(s * 1.05, 0.25, s * 1.05) }, [])
  return (
    <>
      <Aurora position={[0, 55, -90]} rotY={0} a="#f0abfc" b="#67e8f9" />
      <Aurora position={[90, 62, 20]} rotY={-Math.PI / 2} a="#fde68a" b="#c084fc" w={140} />
      <Aurora position={[-80, 58, 30]} rotY={Math.PI / 2} a="#86efac" b="#f9a8d4" w={140} />
      <group ref={isl}>
        <Inst n={Math.round(14 * k)} seed={71} place={islands}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial color="#3b1a66" roughness={0.9} emissive={w.accent} emissiveIntensity={0.25} /></Inst>
        <Inst n={Math.round(14 * k)} seed={71} place={tops}><cylinderGeometry args={[1, 1, 1, 7]} /><meshStandardMaterial color="#fbbf24" emissive={w.color} emissiveIntensity={0.7} /></Inst>
      </group>
      <PulseRing color={w.accent} max={40} period={5} />
      {/* drifting petals / spores */}
      <Sparkles count={Math.round(120 * k)} scale={[90, 40, 90]} position={[0, 20, 0]} size={9} speed={0.25} opacity={0.55} color="#f9a8d4" />
      <Sparkles count={Math.round(80 * k)} scale={[80, 30, 80]} position={[0, 14, 0]} size={5} speed={0.5} opacity={0.8} color="#fde68a" />
    </>
  )
}

function SpaceFX({ w, k }: { w: WorldDef; k: number }) {
  const blink = useRef<Mesh>(null)
  useFrame(({ clock }) => { if (blink.current) (blink.current.material as MeshBasicMaterial).opacity = 0.35 + (Math.sin(clock.elapsedTime * 3) > 0.7 ? 0.65 : 0) })
  return (
    <>
      <Comets n={Math.max(2, Math.round(4 * k))} color="#e0e7ff" />
      {/* nebula glow clouds */}
      {([[-110, 50, -90, '#7c3aed', 150], [120, 30, 80, '#fb7185', 120], [20, 70, -150, '#38bdf8', 170]] as const).map(([x, y, z, c, s], i) => (
        <mesh key={i} position={[x, y, z]} renderOrder={-2}>
          <sphereGeometry args={[s, 16, 12]} />
          <meshBasicMaterial color={c} transparent opacity={0.07} blending={AdditiveBlending} side={BackSide} depthWrite={false} toneMapped={false} fog={false} />
        </mesh>
      ))}
      {/* station beacon */}
      <mesh ref={blink} position={[0, 27, 0]}><sphereGeometry args={[0.7, 12, 12]} /><meshBasicMaterial color={w.accent} transparent opacity={0.5} toneMapped={false} /></mesh>
      <Shaft position={[0, 36, 0]} color={w.accent} h={36} r0={0.2} r1={1.4} opacity={0.18} />
      <PulseRing color={w.color} max={44} period={5} />
      <Sparkles count={Math.round(90 * k)} scale={[110, 50, 110]} position={[0, 20, 0]} size={2.2} speed={0.1} opacity={0.8} color="#ffffff" />
    </>
  )
}

/** Tall faint beam above an uncollected orb so players can spot it from across the island. */
export function OrbBeacon({ color, secret }: { color: string; secret: boolean }) {
  return <Shaft position={[0, 14, 0]} color={secret ? '#ffffff' : color} h={28} r0={0.06} r1={0.45} opacity={secret ? 0.28 : 0.16} />
}

export default function WorldFX({ wi, w }: { wi: number; w: WorldDef }) {
  const touch = useStore.getState().touch
  const k = touch ? 0.5 : 1
  return (
    <>
      <Ground kind={wi} />
      {wi === 0 && <CyberFX w={w} k={k} />}
      {wi === 1 && <NatureFX w={w} k={k} />}
      {wi === 2 && <InnovFX w={w} k={k} />}
      {wi === 3 && <CreativeFX w={w} k={k} />}
      {wi === 4 && <SpaceFX w={w} k={k} />}
    </>
  )
}
