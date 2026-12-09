import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skillGroups } from '../data/chapters'
import { useStore } from '../state/store'
import { Floor, Glow, Metal, Shards, Spin, Towers, rng } from './kit'
import { MIND_AT, type V3 } from './timeline'

const LAYERS = [5, 8, 8, 5]
const LAYER_X = [-18, -6, 6, 18]

function useNet() {
  return useMemo(() => {
    const r = rng(42)
    const nodes: V3[][] = LAYERS.map((n, li) => Array.from({ length: n }, (_, k) => [LAYER_X[li], (k - (n - 1) / 2) * 2.6, ((k % 3) - 1) * 3 + (r() - 0.5) * 2] as V3))
    const edges: [V3, V3][] = []
    for (let l = 0; l < LAYERS.length - 1; l++) nodes[l].forEach((a) => nodes[l + 1].forEach((b) => edges.push([a, b])))
    return { nodes, flat: nodes.flat(), edges }
  }, [])
}

/** Neural-network lattice: glowing nodes, edges and travelling signals. */
function Network() {
  const { flat, edges } = useNet()
  const nodeMesh = useRef<THREE.InstancedMesh>(null)
  const sigMesh = useRef<THREE.InstancedMesh>(null)
  const reduced = useStore((s) => s.reduced)
  const geo = useMemo(() => {
    const arr = new Float32Array(edges.length * 6)
    edges.forEach(([a, b], i) => arr.set([...a, ...b], i * 6))
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); return g
  }, [edges])
  const sig = useMemo(() => { const r = rng(7); return Array.from({ length: 46 }, () => ({ e: Math.floor(r() * edges.length), s: 0.15 + r() * 0.35, o: r() })) }, [edges])
  const d = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => { /* initial node matrices */
    flat.forEach((n, i) => { d.position.set(...n); d.scale.setScalar(1); d.updateMatrix(); nodeMesh.current!.setMatrixAt(i, d.matrix) })
    nodeMesh.current!.instanceMatrix.needsUpdate = true
  }, [flat, d])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flat.forEach((n, i) => { d.position.set(...n); d.scale.setScalar(reduced ? 1 : 1 + Math.sin(t * 1.6 + i) * 0.25); d.updateMatrix(); nodeMesh.current!.setMatrixAt(i, d.matrix) })
    nodeMesh.current!.instanceMatrix.needsUpdate = true
    sig.forEach((s, i) => {
      const [a, b] = edges[s.e]; const u = (t * s.s + s.o) % 1
      d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); d.scale.setScalar(1); d.updateMatrix(); sigMesh.current!.setMatrixAt(i, d.matrix)
    })
    sigMesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <lineSegments geometry={geo}><lineBasicMaterial color="#3ab8dd" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></lineSegments>
      <instancedMesh ref={nodeMesh} args={[undefined, undefined, flat.length]} frustumCulled={false}><sphereGeometry args={[0.55, 16, 16]} /><Glow color="#8ce8ff" /></instancedMesh>
      <instancedMesh ref={sigMesh} args={[undefined, undefined, sig.length]} frustumCulled={false}><sphereGeometry args={[0.2, 8, 8]} /><Glow color="#ffffff" /></instancedMesh>
      <Spin speed={0.15}><mesh><icosahedronGeometry args={[3.6, 1]} /><meshBasicMaterial color="#8ce8ff" wireframe transparent opacity={0.35} toneMapped={false} /></mesh></Spin>
    </group>
  )
}

const RING = [{ r: 15, tilt: [1.1, 0.2] }, { r: 19, tilt: [0.5, 0.9] }, { r: 23, tilt: [1.35, -0.6] }, { r: 27, tilt: [0.25, 0.3] }] as const
const RING_COLOR = ['#8ce8ff', '#72e5bd', '#9aa8ff', '#ffb86b']

/** One orbiting ring per skill group; the ring for the current step glows. */
function SkillRing({ idx, active }: { idx: number; active: boolean }) {
  const g = skillGroups[idx]
  const ring = RING[idx]
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: RING_COLOR[idx], transparent: true, opacity: 0.25, toneMapped: false }), [idx])
  const spin = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    mat.opacity += ((active ? 1 : 0.22) - mat.opacity) * Math.min(1, dt * 4)
    if (spin.current) spin.current.rotation.z += dt * (0.12 + idx * 0.05) * (idx % 2 ? -1 : 1)
  })
  return (
    <group rotation={[ring.tilt[0], ring.tilt[1], 0]}>
      <group ref={spin}>
        <mesh><torusGeometry args={[ring.r, 0.07, 8, 160]} /><primitive object={mat} attach="material" /></mesh>
        {g.items.map((_, k) => {
          const a = (k / g.items.length) * Math.PI * 2
          return <mesh key={k} position={[Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0]}><icosahedronGeometry args={[active ? 1.1 : 0.7, 0]} /><Metal tone="white" /></mesh>
        })}
      </group>
    </group>
  )
}

/** Education monolith — glows on step 0. */
function EduMonolith({ active }: { active: boolean }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#8ce8ff', transparent: true, opacity: 0.4, toneMapped: false }), [])
  useFrame((_, dt) => { mat.opacity += ((active ? 1 : 0.35) - mat.opacity) * Math.min(1, dt * 4) })
  return (
    <group position={[-34, -10, 0]}>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[7, 7.6, 1, 48]} /><Metal tone="dark" /></mesh>
      <mesh position={[0, 9.5, 0]}><boxGeometry args={[9, 17, 1.2]} /><Metal /></mesh>
      {[[-4.6, 0], [4.6, 0]].map(([x], i) => <mesh key={i} position={[x, 9.5, 0.7]}><boxGeometry args={[0.18, 17.2, 0.1]} /><primitive object={mat} attach="material" /></mesh>)}
      <mesh position={[0, 18.2, 0.7]}><boxGeometry args={[9.4, 0.18, 0.1]} /><primitive object={mat} attach="material" /></mesh>
      <Spin speed={0.6}><mesh position={[0, 23, 0]}><octahedronGeometry args={[2, 0]} /><Metal tone="gold" /></mesh></Spin>
      <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[7.2, 7.4, 64]} /><primitive object={mat} attach="material" /></mesh>
      <pointLight position={[0, 12, 8]} color="#8ce8ff" intensity={active ? 240 : 80} distance={45} decay={2} />
    </group>
  )
}

export default function Mind3D({ step, rings }: { step: number; rings: number[] }) {
  const q = useStore((s) => s.quality)
  return (
    <group>
      <Floor center={[0, 0, MIND_AT[2]]} size={200} />
      <Towers center={[0, 0, MIND_AT[2]]} count={q === 'high' ? 26 : 14} rMin={52} rMax={96} hMax={48} seed={23} />
      <group position={MIND_AT}>
        <Network />
        {skillGroups.map((_, i) => <SkillRing key={i} idx={i} active={rings.includes(i)} />)}
        <EduMonolith active={step === 0} />
        <pointLight color="#8ce8ff" intensity={300} distance={80} decay={2} />
      </group>
      <Shards center={[0, 14, MIND_AT[2]]} count={q === 'high' ? 10 : 5} spread={44} seed={9} />
    </group>
  )
}
