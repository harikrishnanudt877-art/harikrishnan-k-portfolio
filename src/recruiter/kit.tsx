import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { near, type V3 } from './timeline'

export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Polished metal. `tone` picks the base colour. */
export function Metal({ tone = 'steel' }: { tone?: 'steel' | 'dark' | 'gold' | 'white' }) {
  const c = { steel: '#b4c4d2', dark: '#26364a', gold: '#d9b25f', white: '#dfe9f2' }[tone]
  const r = { steel: 0.16, dark: 0.34, gold: 0.24, white: 0.22 }[tone]
  return <meshPhysicalMaterial color={c} metalness={1} roughness={r} clearcoat={tone === 'dark' ? 0.2 : 0.6} envMapIntensity={1.3} />
}

/** Self-lit material that blooms (not tone-mapped). */
export function Glow({ color = '#8ce8ff', opacity = 1 }: { color?: string; opacity?: number }) {
  return <meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
}

/** Mounts children only while the scroll position is near [lo, hi] — keeps far chapters free. */
export function Mount({ lo, hi, m = 0.07, children }: { lo: number; hi: number; m?: number; children: ReactNode }) {
  const [on, setOn] = useState(near(lo, hi, m))
  useFrame(() => { const n = near(lo, hi, m); if (n !== on) setOn(n) })
  return on ? <>{children}</> : null
}

/** Ring of light-banded monolith towers (architecture). `clear` = [from,to] angular gap (radians, 0 = +Z). */
export function Towers({ center = [0, 0, 0] as V3, count = 40, rMin = 50, rMax = 120, hMax = 60, seed = 1, clear }: { center?: V3; count?: number; rMin?: number; rMax?: number; hMax?: number; seed?: number; clear?: [number, number] }) {
  const body = useRef<THREE.InstancedMesh>(null)
  const bands = useRef<THREE.InstancedMesh>(null)
  const list = useMemo(() => {
    const r = rng(seed)
    const out: { x: number; z: number; w: number; h: number }[] = []
    let guard = 0
    while (out.length < count && guard++ < count * 8) {
      const a = r() * Math.PI * 2
      if (clear && a > clear[0] && a < clear[1]) continue
      const d = rMin + r() * (rMax - rMin)
      out.push({ x: center[0] + Math.sin(a) * d, z: center[2] + Math.cos(a) * d, w: 3 + r() * 5, h: 12 + r() * r() * hMax * 1.6 })
    }
    return out
  }, [center, count, rMin, rMax, hMax, seed, clear])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    list.forEach((t, i) => {
      d.rotation.set(0, 0, 0); d.position.set(t.x, t.h / 2, t.z); d.scale.set(t.w, t.h, t.w); d.updateMatrix(); body.current!.setMatrixAt(i, d.matrix)
      ;[0.55, 0.86].forEach((f, k) => { d.position.set(t.x, t.h * f, t.z); d.scale.set(t.w * 1.04, 0.22, t.w * 1.04); d.updateMatrix(); bands.current!.setMatrixAt(i * 2 + k, d.matrix) })
    })
    body.current!.instanceMatrix.needsUpdate = true; bands.current!.instanceMatrix.needsUpdate = true
  }, [list])
  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, list.length]} frustumCulled={false}><boxGeometry /><Metal tone="dark" /></instancedMesh>
      <instancedMesh ref={bands} args={[undefined, undefined, list.length * 2]} frustumCulled={false}><boxGeometry /><Glow color="#6fd8f5" /></instancedMesh>
    </>
  )
}

/** Dark glossy floor with grid. `reflect` adds a real mirror reflection (high quality only). */
export function Floor({ center = [0, 0, 0] as V3, size = 220, reflect = false }: { center?: V3; size?: number; reflect?: boolean }) {
  return (
    <group position={[center[0], 0, center[2]]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[size, size]} />
        {reflect
          ? <MeshReflectorMaterial blur={[300, 80]} resolution={512} mixBlur={1} mixStrength={28} roughness={0.9} depthScale={1.1} minDepthThreshold={0.4} maxDepthThreshold={1.4} color="#0a1118" metalness={0.6} mirror={0} />
          : <meshStandardMaterial color="#0a1118" metalness={0.9} roughness={0.38} envMapIntensity={0.8} />}
      </mesh>
      <gridHelper args={[size, size / 4, '#1f7c99', '#0e2a38']} position={[0, 0.03, 0]} />
    </group>
  )
}

/** Slowly tumbling metallic shards. */
export function Shards({ center = [0, 10, 0] as V3, count = 12, spread = 40, seed = 3, tone = 'steel' as 'steel' | 'gold' }: { center?: V3; count?: number; spread?: number; seed?: number; tone?: 'steel' | 'gold' }) {
  const items = useMemo(() => { const r = rng(seed); return Array.from({ length: count }, () => ({ p: [(r() - 0.5) * spread * 2, (r() - 0.3) * spread * 0.7, (r() - 0.5) * spread * 2] as V3, s: 0.8 + r() * 2.2, k: Math.floor(r() * 3), sp: 0.2 + r() * 0.6 })) }, [count, spread, seed])
  return (
    <group position={center}>
      {items.map((it, i) => (
        <Float key={i} speed={1 + it.sp} rotationIntensity={0.6} floatIntensity={1.4}>
          <Spin speed={it.sp}>
            <mesh position={it.p} scale={it.s}>
              {it.k === 0 ? <octahedronGeometry args={[1, 0]} /> : it.k === 1 ? <icosahedronGeometry args={[1, 0]} /> : <tetrahedronGeometry args={[1.2, 0]} />}
              <Metal tone={tone} />
            </mesh>
          </Spin>
        </Float>
      ))}
    </group>
  )
}

export function Spin({ speed = 0.3, axis = 'y', children }: { speed?: number; axis?: 'x' | 'y' | 'z'; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (g.current) g.current.rotation[axis] += dt * speed })
  return <group ref={g}>{children}</group>
}
