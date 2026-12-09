import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../state/store'
import { Floor, Glow, Metal, Shards, Spin, Towers } from './kit'
import type { V3 } from './timeline'

function Bar({ p, s, r = 0 }: { p: V3; s: V3; r?: number }) {
  return <mesh position={p} rotation={[0, 0, r]}><boxGeometry args={s} /><Metal /></mesh>
}

/** Massive extruded metallic HK monogram. */
function HK() {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime
    g.current.rotation.y = Math.sin(t * 0.3) * 0.12
    g.current.position.y = 8 + Math.sin(t * 0.8) * 0.25
  })
  return (
    <group ref={g} position={[0, 8, 0]}>
      {/* H */}
      <Bar p={[-9, 0, 0]} s={[1.8, 10, 2.2]} /><Bar p={[-3.4, 0, 0]} s={[1.8, 10, 2.2]} /><Bar p={[-6.2, 0, 0]} s={[3.8, 1.7, 2.2]} />
      {/* K */}
      <Bar p={[2.6, 0, 0]} s={[1.8, 10, 2.2]} /><Bar p={[6.05, 2.25, 0]} s={[1.8, 7.5, 2.2]} r={-0.747} /><Bar p={[6.7, -1.7, 0]} s={[1.8, 7.8, 2.2]} r={0.567} />
      {/* light blade under the monogram */}
      <mesh position={[0.4, -6.4, 0]}><boxGeometry args={[21, 0.12, 0.5]} /><Glow /></mesh>
      <pointLight position={[0, 2, 8]} color="#8ce8ff" intensity={260} distance={70} decay={2} />
    </group>
  )
}

function Arches() {
  return (
    <group position={[0, 0, -16]}>
      <Spin speed={0.04} axis="z"><mesh position={[0, 15, 0]}><torusGeometry args={[24, 0.6, 24, 128]} /><Metal /></mesh></Spin>
      <mesh position={[0, 15, 0]}><torusGeometry args={[22.6, 0.07, 8, 128]} /><Glow /></mesh>
      <Spin speed={-0.05} axis="y"><mesh position={[0, 15, 0]} rotation={[1.2, 0, 0]}><torusGeometry args={[36, 0.35, 16, 128]} /><Metal tone="dark" /></mesh></Spin>
      {/* gate pillars */}
      {[-30, 30].map((x) => (
        <group key={x} position={[x, 0, 6]}>
          <mesh position={[0, 20, 0]}><boxGeometry args={[3.4, 40, 3.4]} /><Metal tone="dark" /></mesh>
          <mesh position={[0, 20, 1.75]}><boxGeometry args={[0.35, 38, 0.1]} /><Glow /></mesh>
        </group>
      ))}
    </group>
  )
}

export default function Hero3D() {
  const q = useStore((s) => s.quality)
  const hi = q === 'high'
  return (
    <group>
      <Floor size={260} reflect={hi} />
      <Towers count={hi ? 44 : 22} rMin={55} rMax={130} hMax={62} seed={11} clear={[-0.55, 0.55]} />
      <Arches />
      <HK />
      <Shards center={[0, 14, -4]} count={hi ? 14 : 7} spread={34} seed={5} />
      {hi && <Sparkles count={120} scale={[90, 40, 90]} position={[0, 16, 0]} size={3} speed={0.25} color="#8ce8ff" />}
    </group>
  )
}
