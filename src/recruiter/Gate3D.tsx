import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../state/store'
import { Floor, Glow, Metal, Shards, Spin, Towers } from './kit'
import { GATE_AT } from './timeline'

/** Chapter 4 — a monumental gateway with an ascending light beam. */
export default function Gate3D() {
  const q = useStore((s) => s.quality)
  const beam = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { if (beam.current) (beam.current.material as THREE.MeshBasicMaterial).opacity = 0.06 + Math.sin(clock.elapsedTime * 1.3) * 0.02 })
  return (
    <group>
      <Floor center={[0, 0, GATE_AT[2]]} size={220} />
      <Towers center={GATE_AT} count={q === 'high' ? 34 : 18} rMin={42} rMax={100} hMax={70} seed={53} clear={[Math.PI - 0.5, Math.PI + 0.5]} />
      <group position={GATE_AT}>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[14, 15, 0.6, 72]} /><Metal tone="dark" /></mesh>
        <mesh position={[0, 0.65, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[13.4, 13.7, 96]} /><Glow /></mesh>
        <Spin speed={0.18} axis="z"><mesh position={[0, 16, 0]}><torusGeometry args={[11, 0.5, 20, 128]} /><Metal /></mesh></Spin>
        <Spin speed={-0.12} axis="z"><mesh position={[0, 16, 0]}><torusGeometry args={[15, 0.3, 16, 128]} /><Metal tone="gold" /></mesh></Spin>
        <Spin speed={0.08} axis="z"><mesh position={[0, 16, 0]}><torusGeometry args={[19.5, 0.2, 12, 160]} /><Metal tone="dark" /></mesh></Spin>
        <mesh position={[0, 16, 0]}><torusGeometry args={[10.2, 0.06, 8, 128]} /><Glow /></mesh>
        <mesh position={[0, 16, 0]}><circleGeometry args={[10, 64]} /><Glow color="#8ce8ff" opacity={0.08} /></mesh>
        <mesh ref={beam} position={[0, 70, 0]}><cylinderGeometry args={[1.6, 7, 140, 40, 1, true]} /><meshBasicMaterial color="#8ce8ff" transparent opacity={0.06} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
        {[[-12, -4], [12, -4], [-12, 6], [12, 6]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 3.2, 0]}><boxGeometry args={[1.8, 6.4, 1.8]} /><Metal tone="dark" /></mesh>
            <mesh position={[0, 6.7, 0]}><octahedronGeometry args={[0.9, 0]} /><Glow color={['#8ce8ff', '#9aa8ff', '#72e5bd', '#ffb86b'][i]} /></mesh>
          </group>
        ))}
        <pointLight position={[0, 14, 6]} color="#8ce8ff" intensity={520} distance={90} decay={2} />
      </group>
      <Shards center={[0, 18, GATE_AT[2]]} count={q === 'high' ? 14 : 7} spread={32} seed={61} />
      <Sparkles count={q === 'high' ? 260 : 90} scale={[40, 80, 40]} position={[0, 40, GATE_AT[2]]} size={4} speed={0.5} color="#bff4ff" />
    </group>
  )
}
