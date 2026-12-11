import { useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { buildProjects, type VisualId } from '../data/chapters'
import { useStore } from '../state/store'
import { Floor, Glow, Metal, Shards, Spin, Towers, rng } from './kit'
import { BUILD_AT, STATION_P0, STATION_STEP, stationAngle, stationPos, tl } from './timeline'

const d = new THREE.Object3D()
const tint = (c: string) => new THREE.Color(c)

/* ───────── 1 · Smart Waste Management — sorting line with vision boxes + robot arm (illustrative) ───────── */
function Waste() {
  const items = useRef<THREE.InstancedMesh>(null)
  const boxes = useRef<THREE.InstancedMesh>(null)
  const a1 = useRef<THREE.Group>(null), a2 = useRef<THREE.Group>(null), base = useRef<THREE.Group>(null)
  const N = 6
  useLayoutEffect(() => {
    const cols = ['#e5484d', '#3b82f6', '#f5c542', '#72e5bd', '#c084fc', '#f5c542']
    cols.forEach((c, i) => items.current!.setColorAt(i, tint(c)))
    items.current!.instanceColor!.needsUpdate = true
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < N; i++) {
      const u = (t * 0.1 + i / N) % 1
      d.position.set(-8 + 16 * u, 1.6, 0); d.rotation.set(0, t * 0.5 + i, 0); d.scale.set(1, 1, 1); d.updateMatrix(); items.current!.setMatrixAt(i, d.matrix)
      d.rotation.set(0, 0, 0); d.scale.setScalar(u > 0.18 && u < 0.78 ? 1 : 0.001); d.updateMatrix(); boxes.current!.setMatrixAt(i, d.matrix)
    }
    items.current!.instanceMatrix.needsUpdate = true; boxes.current!.instanceMatrix.needsUpdate = true
    if (base.current) base.current.rotation.y = Math.sin(t * 0.8) * 0.7
    if (a1.current) a1.current.rotation.z = 0.35 + Math.sin(t * 1.6) * 0.3
    if (a2.current) a2.current.rotation.z = -0.9 + Math.sin(t * 1.6 + 1) * 0.35
  })
  return (
    <group position={[0, 0.6, 0]}>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[18, 0.6, 3.2]} /><Metal tone="dark" /></mesh>
      {[-1.5, 1.5].map((z) => <mesh key={z} position={[0, 0.65, z]}><boxGeometry args={[18, 0.08, 0.1]} /><Glow color="#72e5bd" /></mesh>)}
      <instancedMesh ref={items} args={[undefined, undefined, N]} frustumCulled={false}><boxGeometry args={[1.1, 1.1, 1.1]} /><meshStandardMaterial roughness={0.5} metalness={0.1} /></instancedMesh>
      <instancedMesh ref={boxes} args={[undefined, undefined, N]} frustumCulled={false}><boxGeometry args={[1.8, 1.8, 1.8]} /><meshBasicMaterial color="#72e5bd" wireframe toneMapped={false} /></instancedMesh>
      <group position={[0, 0.6, -4.6]}>
        <mesh><cylinderGeometry args={[1.5, 1.8, 1.2, 32]} /><Metal /></mesh>
        <group ref={base} position={[0, 0.6, 0]}>
          <group ref={a1}><mesh position={[0, 2.6, 0]}><boxGeometry args={[0.9, 5.2, 0.9]} /><Metal tone="white" /></mesh>
            <group ref={a2} position={[0, 5.2, 0]}><mesh position={[2.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}><boxGeometry args={[0.7, 4.2, 0.7]} /><Metal /></mesh><mesh position={[4.3, -0.5, 0]}><sphereGeometry args={[0.55, 16, 16]} /><Glow color="#72e5bd" /></mesh></group></group>
        </group>
      </group>
      {[-3.4, 0, 3.4].map((z, i) => <mesh key={z} position={[11.6, 0.9, z]}><boxGeometry args={[2.8, 1.8, 2.4]} /><meshStandardMaterial color={['#3b82f6', '#f5c542', '#72e5bd'][i]} metalness={0.4} roughness={0.4} emissive={['#3b82f6', '#f5c542', '#72e5bd'][i]} emissiveIntensity={0.25} /></mesh>)}
    </group>
  )
}

/* ───────── 2 · Driver Drowsiness Detection — face landmarks + eye-aspect scan ───────── */
function Drowsy() {
  const lids = useRef<(THREE.Group | null)[]>([])
  const scan = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const pts = useMemo(() => {
    const out: number[] = []; const n = 800
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963
      const x = Math.cos(th) * r, z = Math.sin(th) * r
      if (z > -0.25) out.push(x * 4, y * 5.2, z * 3.6)
    }
    return new Float32Array(out)
  }, [])
  const eye = useMemo(() => new Float32Array([-1, 0, 0, -0.5, 0.45, 0, 0.5, 0.45, 0, 1, 0, 0, 0.5, -0.45, 0, -0.5, -0.45, 0]), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const open = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.cos(t * 0.9), 0.6)
    lids.current.forEach((l) => l && l.scale.set(1, open, 1))
    if (scan.current) scan.current.position.y = Math.sin(t * 0.9) * 4.8
    if (head.current) head.current.rotation.y = Math.sin(t * 0.35) * 0.45
  })
  return (
    <group position={[0, 6.6, 0]} scale={0.85}>
      <Float speed={1.2} floatIntensity={0.8}>
        <group ref={head}>
          <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry><pointsMaterial color="#8ce8ff" size={0.16} sizeAttenuation transparent opacity={0.85} toneMapped={false} depthWrite={false} /></points>
          {[-1.7, 1.7].map((x, i) => (
            <group key={x} position={[x, 0.9, 3.5]}>
              <group ref={(el) => { lids.current[i] = el }} scale={[1, 1, 1]}>
                <lineLoop><bufferGeometry><bufferAttribute attach="attributes-position" args={[eye, 3]} /></bufferGeometry><lineBasicMaterial color="#72e5bd" toneMapped={false} /></lineLoop>
                {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[eye[k * 3], eye[k * 3 + 1], 0]}><sphereGeometry args={[0.1, 8, 8]} /><Glow color="#ffffff" /></mesh>)}
              </group>
              <mesh position={[0, 0, -0.1]}><sphereGeometry args={[0.38, 16, 16]} /><Glow color="#72e5bd" opacity={0.6} /></mesh>
            </group>
          ))}
          <mesh ref={scan} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[4.3, 0.04, 8, 96]} /><Glow color="#72e5bd" /></mesh>
        </group>
      </Float>
    </group>
  )
}

/* ───────── 3 · eSIM — in development: gold chip with partial-progress arc ───────── */
function Esim() {
  const pads = useMemo(() => Array.from({ length: 6 }, (_, i) => [((i % 2) - 0.5) * 2.2, 0.28, (Math.floor(i / 2) - 1) * 1.6] as const), [])
  return (
    <group position={[0, 8, 0]}>
      <Float speed={1.4} rotationIntensity={0.25} floatIntensity={1}>
        <Spin speed={0.45}>
          <group rotation={[0.5, 0, 0.1]}>
            <mesh><boxGeometry args={[7.4, 0.36, 5.2]} /><Metal tone="gold" /></mesh>
            {pads.map((p, i) => <mesh key={i} position={[p[0], p[1], p[2]]}><boxGeometry args={[1.9, 0.18, 1.3]} /><meshPhysicalMaterial color="#f3d98b" metalness={1} roughness={0.12} /></mesh>)}
            <mesh position={[0, 0.22, 0]}><boxGeometry args={[7.6, 0.05, 5.4]} /><Glow color="#ffb86b" opacity={0.35} /></mesh>
          </group>
        </Spin>
        <Spin speed={-0.7} axis="z"><mesh rotation={[1.2, 0, 0]}><torusGeometry args={[6.4, 0.07, 8, 96, Math.PI * 1.3]} /><Glow color="#ffb86b" /></mesh></Spin>
        <Spin speed={0.3} axis="z"><mesh rotation={[1.2, 0.4, 0]}><torusGeometry args={[8, 0.04, 8, 96]} /><Glow color="#ffb86b" opacity={0.35} /></mesh></Spin>
      </Float>
    </group>
  )
}

/* ───────── 4 · Campus Faculty Resource Reservation — timetable wall of bookable slots ───────── */
function Campus() {
  const tiles = useRef<THREE.InstancedMesh>(null)
  const C = 6, R = 4
  useLayoutEffect(() => {
    for (let i = 0; i < C * R; i++) { d.position.set((i % C - (C - 1) / 2) * 2.2, 4 + Math.floor(i / C) * 1.8, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); tiles.current!.setMatrixAt(i, d.matrix); tiles.current!.setColorAt(i, tint('#1d2a44')) }
    tiles.current!.instanceMatrix.needsUpdate = true
  }, [])
  const on = useMemo(() => tint('#9aa8ff'), []), off = useMemo(() => tint('#1d2a44'), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < C * R; i++) tiles.current!.setColorAt(i, Math.sin(t * 0.7 + i * 1.7) > 0.15 ? on : off)
    tiles.current!.instanceColor!.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={tiles} args={[undefined, undefined, C * R]} frustumCulled={false}><boxGeometry args={[2, 1.5, 0.3]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
      <mesh position={[0, 10.9, 0]}><boxGeometry args={[14.2, 0.1, 0.1]} /><Glow color="#9aa8ff" /></mesh>
      <mesh position={[0, 6.7, -0.5]}><boxGeometry args={[14.4, 9, 0.2]} /><Metal tone="dark" /></mesh>
      {[[-10, 7], [-13, 11], [10.5, 9]].map(([x, h], i) => <mesh key={i} position={[x, h / 2, -3]}><boxGeometry args={[3, h, 3]} /><Metal tone="dark" /></mesh>)}
    </group>
  )
}

/* ───────── 5 · Community Vertical Hydroponic Farming — vertical towers with falling water ───────── */
function Hydro() {
  const drops = useRef<THREE.InstancedMesh>(null)
  const N = 36
  const seeds = useMemo(() => { const r = rng(5); return Array.from({ length: N }, (_, i) => ({ x: [-4.6, 0, 4.6][i % 3] + (r() - 0.5) * 1.2, o: r(), s: 0.3 + r() * 0.3 })) }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    seeds.forEach((s, i) => { d.position.set(s.x, 9.5 - ((t * s.s + s.o) % 1) * 9, 0.9); d.scale.set(1, 1.6, 1); d.rotation.set(0, 0, 0); d.updateMatrix(); drops.current!.setMatrixAt(i, d.matrix) })
    drops.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      {[-4.6, 0, 4.6].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 5, 0]}><cylinderGeometry args={[1, 1.1, 10, 24]} /><Metal tone="white" /></mesh>
          {[2, 4, 6, 8].map((y) => <group key={y} position={[0, y, 0]}><mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.5, 0.2, 10, 24]} /><Metal /></mesh><mesh position={[0, 0.5, 1.6]}><sphereGeometry args={[0.55, 12, 12]} /><meshStandardMaterial color="#3fbf7f" emissive="#1e8f5a" emissiveIntensity={0.8} /></mesh></group>)}
        </group>
      ))}
      <instancedMesh ref={drops} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.12, 8, 8]} /><Glow color="#5eead4" /></instancedMesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[8.5, 48]} /><Glow color="#5eead4" opacity={0.18} /></mesh>
    </group>
  )
}

const VIS: Record<VisualId, ComponentType> = { waste: Waste, drowsy: Drowsy, esim: Esim, campus: Campus, hydro: Hydro }

// Instanced scenery takes each exhibit beyond the plinth, using the project's own visual language.
function ProjectSetting({visual,accent}:{visual:VisualId;accent:string}) {
  const structures=useRef<THREE.InstancedMesh>(null)
  const lamps=useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(()=>{
    const seed=rng(27), o=new THREE.Object3D()
    for(let i=0;i<40;i++){
      const row=Math.floor(i/10),col=i%10
      o.rotation.set(0,0,0)
      const x=(col-4.5)*3.2, z=-15-row*3
      if(visual==='hydro'){o.position.set(x,4,z);o.rotation.z=Math.sin(i)*.34;o.scale.set(.65,5+seed()*4,.7)}
      else if(visual==='drowsy'){o.position.set((i%2?1:-1)*(5+row*2),2,-8-col*3);o.scale.set(.16,4,.16)}
      else if(visual==='esim'){o.position.set(x,3+Math.sin(i*.6)*3,z);o.rotation.z=i*.7;o.scale.set(.12,6,.12)}
      else if(visual==='campus'){o.position.set(x,2+row*1.4,z);o.scale.set(2.7,4+row*2,2.3)}
      else {o.position.set(x,2,z);o.rotation.z=i%2?.45:-.45;o.scale.set(.38,5,.6)}
      o.updateMatrix();structures.current!.setMatrixAt(i,o.matrix)
      o.position.y+=o.scale.y*.48;o.scale.set(visual==='campus'?2:.52,.24,.6)
      o.updateMatrix();lamps.current!.setMatrixAt(i,o.matrix)
    }
    structures.current!.computeBoundingSphere();lamps.current!.computeBoundingSphere()
  },[visual])
  return <>
    <instancedMesh ref={structures} args={[undefined,undefined,40]}><boxGeometry/><meshStandardMaterial color={visual==='hydro'?'#338565':'#34455b'} metalness={.46} roughness={.38}/></instancedMesh>
    <instancedMesh ref={lamps} args={[undefined,undefined,40]}><boxGeometry/><meshBasicMaterial color={accent}/></instancedMesh>
  </>
}

function Dais({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[10, 10.6, 0.6, 64]} /><Metal tone="dark" /></mesh>
      <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[9.6, 9.85, 96]} /><Glow color={color} /></mesh>
      
      <pointLight position={[0, 10, 6]} color={color} intensity={70} distance={30} decay={2} />
    </group>
  )
}

function Station({ i, active }: { i: number; active: boolean }) {
  const [show, setShow] = useState(false)
  useFrame(() => { const s = Math.abs((tl.p - STATION_P0) / STATION_STEP - i) < 1.7; if (s !== show) setShow(s) })
  const p = buildProjects[i]
  const Vis = VIS[p.visual]
  const pos = stationPos(i)
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (g.current) { const k = active ? 1 : 0.92; g.current.scale.setScalar(g.current.scale.x + (k - g.current.scale.x) * Math.min(1, dt * 3)) } })
  return (
    <group position={pos} rotation={[0, -stationAngle(i), 0]}>
      <group ref={g}>{show && (<><ProjectSetting visual={p.visual} accent={p.accent}/><Dais color={p.accent} /><Vis /></>)}</group>
    </group>
  )
}

export default function Builder3D({ station }: { station: number }) {
  const q = useStore((s) => s.quality)
  return (
    <group>
      <Floor center={[0, 0, BUILD_AT[2] - 10]} size={220} />
      <Towers center={BUILD_AT} count={q === 'high' ? 30 : 16} rMin={62} rMax={110} hMax={50} seed={31} />
      {buildProjects.map((_, i) => <Station key={i} i={i} active={i === station} />)}
      <Spin speed={0.05}><mesh position={[0, 0.1, BUILD_AT[2]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[5, 5.15, 96]} /><Glow /></mesh></Spin>
      <Shards center={[0, 16, BUILD_AT[2]]} count={q === 'high' ? 12 : 6} spread={30} seed={17} />
      {q === 'high' && <Sparkles count={100} scale={[80, 30, 80]} position={[0, 12, BUILD_AT[2]]} size={2.5} speed={0.2} color="#9fdcf0" />}
    </group>
  )
}
