import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Sparkles } from '@react-three/drei'
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, InstancedMesh, Object3D, RepeatWrapping, SRGBColorSpace } from 'three'
import { useStore } from '../state/store'
import { HUB_R, ZONE_R, zoneCenter, zones } from './layout'
import { HoloMat, HubFloor } from './Atmos'

const dummy = new Object3D()
const mulberry = (a: number) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function windowTexture() {
  const c = document.createElement('canvas')
  c.width = 64; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128)
  const r = mulberry(11)
  for (let y = 4; y < 124; y += 8) for (let x = 4; x < 60; x += 8) {
    const v = r()
    if (v > 0.55) { g.fillStyle = v > 0.93 ? '#fef9c3' : v > 0.75 ? '#7dd3fc' : '#1d6fa8'; g.fillRect(x, y, 4, 5) }
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  return t
}

/** Far skyline of the AI city, drawn as one instanced mesh with a procedural window texture. */
export function Skyline() {
  const ref = useRef<InstancedMesh>(null)
  const touch = useStore.getState().touch
  const N = touch ? 110 : 230
  const tex = useMemo(windowTexture, [])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const r = mulberry(5)
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2
      const rad = 150 + r() * 130
      const h = 18 + Math.pow(r(), 2.2) * 120
      const w = 6 + r() * 10
      dummy.position.set(Math.cos(a) * rad, h / 2 - 1, Math.sin(a) * rad)
      dummy.scale.set(w, h, w * (0.7 + r() * 0.6))
      dummy.rotation.set(0, r() * 3, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, new Color().setHSL(0.58 + r() * 0.06, 0.5, 0.1 + r() * 0.08))
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [N])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.9} metalness={0.7} roughness={0.7} />
    </instancedMesh>
  )
}

/** Air traffic: instanced light-cars orbiting the city at different heights. */
export function Traffic() {
  const ref = useRef<InstancedMesh>(null)
  const N = useStore.getState().touch ? 18 : 48
  const data = useMemo(() => {
    const r = mulberry(21)
    return Array.from({ length: N }, () => ({ rad: 40 + r() * 170, h: 14 + r() * 50, sp: (0.03 + r() * 0.08) * (r() > 0.5 ? 1 : -1), a: r() * 6.28 }))
  }, [N])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const r = mulberry(3)
    for (let i = 0; i < N; i++) m.setColorAt(i, new Color(r() > 0.3 ? '#67e8f9' : '#f8fafc'))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [N])
  useFrame((s) => {
    const m = ref.current
    if (!m) return
    const t = s.clock.elapsedTime
    data.forEach((d, i) => {
      const a = d.a + t * d.sp
      dummy.position.set(Math.cos(a) * d.rad, d.h, Math.sin(a) * d.rad)
      dummy.rotation.set(0, -a + (d.sp > 0 ? 0 : Math.PI), 0)
      dummy.scale.set(2.4, 0.22, 0.22)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#ffffff" />
    </instancedMesh>
  )
}

/** Nexus: the central city plaza with a holographic model of the network and spokes to the six zones. */
export function Hub() {
  const inHub = useStore((s) => s.inHub)
  const holo = useRef<Group>(null)
  useFrame((_, dt) => { if (holo.current) holo.current.rotation.y += dt * 0.25 })
  const minis = useMemo(() => {
    const r = mulberry(8)
    return Array.from({ length: 34 }, () => {
      const a = r() * 6.28
      const rd = 0.6 + r() * 3.2
      return { x: Math.cos(a) * rd, z: Math.sin(a) * rd, h: 0.4 + r() * 2.4 }
    })
  }, [])
  return (
    <group>
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[HUB_R, HUB_R + 0.6, 0.5, 72]} />
        <meshStandardMaterial color="#0d1d3c" metalness={0.7} roughness={0.32} />
      </mesh>
      {[HUB_R - 0.6, 15, 9].map((r, i) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02 + i * 0.001, 0]}>
          <ringGeometry args={[r, r + 0.18, 96]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.55 - i * 0.12} />
        </mesh>
      ))}
      <HubFloor />
      {/* spokes */}
      {zones.map((z, i) => {
        const [cx, cz] = zoneCenter(i)
        const len = Math.hypot(cx, cz) - HUB_R - (ZONE_R - 4)
        const mid = HUB_R + len / 2 - 1
        const ang = Math.atan2(cz, cx)
        return (
          <group key={z.id} rotation={[0, -ang, 0]}>
            <mesh position={[mid, -0.12, 0]}>
              <boxGeometry args={[len + 2, 0.24, 8]} />
              <meshStandardMaterial color="#0c1a35" metalness={0.7} roughness={0.32} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[mid, 0.02, s * 3.8]}>
                <boxGeometry args={[len + 2, 0.04, 0.12]} />
                <meshBasicMaterial color={z.color} transparent opacity={0.8} />
              </mesh>
            ))}
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[HUB_R + 4 + k * 5, 0.03, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
                <circleGeometry args={[0.9, 3]} />
                <meshBasicMaterial color={z.color} transparent opacity={0.8} />
              </mesh>
            ))}
            {inHub && (
              <Html position={[HUB_R - 3, 2.2, 0]} center zIndexRange={[4, 0]}>
                <div className="label label-gate">{z.name}</div>
              </Html>
            )}
          </group>
        )
      })}
      {/* holographic city model */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[4.4, 4.8, 0.9, 40]} />
        <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
      </mesh>
      <group ref={holo} position={[0, 1.6, 0]}>
        {minis.map((m, i) => (
          <mesh key={i} position={[m.x, m.h / 2, m.z]}>
            <boxGeometry args={[0.38, m.h, 0.38]} />
            <HoloMat color="#22d3ee" base={0.28} power={1.4} />
          </mesh>
        ))}
        <mesh position={[0, 3.6, 0]}><octahedronGeometry args={[0.7]} /><meshBasicMaterial color="#e0f2fe" wireframe /></mesh>
      </group>
      <mesh position={[0, 4, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[4.8, 0.05, 8, 80]} /><meshBasicMaterial color="#67e8f9" /></mesh>
      <pointLight position={[0, 5, 0]} color="#22d3ee" intensity={26} distance={55} />
      {inHub && <Html position={[0, 9, 0]} center zIndexRange={[4, 0]}><div className="label label-near">NEXUS · AI CITY</div></Html>}
      <Sparkles count={60} scale={[40, 14, 40]} position={[0, 7, 0]} size={2.4} speed={0.3} color="#67e8f9" opacity={0.5} />
    </group>
  )
}

/** Neural City: a floating, pulsing neural network. */
function NeuralGraph({ at }: { at: [number, number, number] }) {
  const nodes = useRef<InstancedMesh>(null)
  const { pts, geo } = useMemo(() => {
    const layers = [4, 6, 6, 3]
    const pts: [number, number, number][] = []
    const idx: number[][] = []
    layers.forEach((n, l) => {
      const row: number[] = []
      for (let i = 0; i < n; i++) { row.push(pts.length); pts.push([(l - 1.5) * 4.2, (i - (n - 1) / 2) * 1.8, ((i + l) % 2 ? 0.8 : -0.8)]) }
      idx.push(row)
    })
    const lines: number[] = []
    for (let l = 0; l < idx.length - 1; l++) idx[l].forEach((a) => idx[l + 1].forEach((b) => lines.push(...pts[a], ...pts[b])))
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(lines, 3))
    return { pts, geo }
  }, [])
  useFrame((s) => {
    const m = nodes.current
    if (!m) return
    pts.forEach((p, i) => {
      dummy.position.set(...p)
      const k = 0.35 + 0.18 * Math.sin(s.clock.elapsedTime * 2.2 + i * 0.9)
      dummy.scale.setScalar(k)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group position={at}>
      <lineSegments geometry={geo}><lineBasicMaterial color="#38bdf8" transparent opacity={0.28} /></lineSegments>
      <instancedMesh ref={nodes} args={[undefined, undefined, pts.length]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshBasicMaterial color="#a5f3fc" />
      </instancedMesh>
    </group>
  )
}

/** Innovation Lab: articulated robot arms and a moving conveyor of crates. */
function RoboticArm({ pos, phase }: { pos: [number, number, number]; phase: number }) {
  const base = useRef<Group>(null)
  const up = useRef<Group>(null)
  const fore = useRef<Group>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime + phase
    if (base.current) base.current.rotation.y = Math.sin(t * 0.55) * 1.1
    if (up.current) up.current.rotation.z = -0.5 + Math.sin(t * 0.9) * 0.35
    if (fore.current) fore.current.rotation.z = 1.2 + Math.sin(t * 1.3) * 0.5
  })
  const mat = <meshStandardMaterial color="#16315c" metalness={0.7} roughness={0.32} emissive="#60a5fa" emissiveIntensity={0.12} />
  return (
    <group position={pos}>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.3, 1.6, 1, 16]} />{mat}</mesh>
      <group ref={base} position={[0, 1, 0]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.9, 1, 0.9]} />{mat}</mesh>
        <group ref={up} position={[0, 1, 0]}>
          <mesh position={[0, 1.7, 0]}><boxGeometry args={[0.55, 3.4, 0.55]} />{mat}</mesh>
          <mesh position={[0, 3.4, 0]}><sphereGeometry args={[0.5, 12, 12]} /><meshBasicMaterial color="#60a5fa" /></mesh>
          <group ref={fore} position={[0, 3.4, 0]}>
            <mesh position={[0, 1.4, 0]}><boxGeometry args={[0.42, 2.8, 0.42]} />{mat}</mesh>
            <mesh position={[0, 2.9, 0]}><boxGeometry args={[0.9, 0.2, 0.3]} /><meshBasicMaterial color="#22d3ee" /></mesh>
          </group>
        </group>
      </group>
    </group>
  )
}

function Conveyor({ at }: { at: [number, number, number] }) {
  const ref = useRef<InstancedMesh>(null)
  useFrame((s) => {
    const m = ref.current
    if (!m) return
    for (let i = 0; i < 6; i++) {
      const x = ((i * 4.4 + s.clock.elapsedTime * 2.2) % 26.4) - 13.2
      dummy.position.set(x, 1.05, 0)
      dummy.scale.set(1.5, 1.1, 1.5)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group position={at}>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[28, 0.5, 2.4]} /><meshStandardMaterial color="#0c1c38" metalness={0.7} roughness={0.32} /></mesh>
      <mesh position={[0, 0.52, 0]}><boxGeometry args={[28, 0.04, 2.0]} /><meshBasicMaterial color="#1d4ed8" /></mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, 6]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1e3a8a" emissive="#60a5fa" emissiveIntensity={0.35} metalness={0.7} roughness={0.32} />
      </instancedMesh>
    </group>
  )
}

/** Knowledge Academy: orbiting holographic pages around the central archive. */
function FloatingPages({ at }: { at: [number, number, number] }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.18 })
  return (
    <group ref={g} position={at}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 6.5, 4 + Math.sin(i * 1.7) * 1.4, Math.sin(a) * 6.5]} rotation={[0.15, -a + Math.PI / 2, 0]}>
            <boxGeometry args={[1.8, 2.4, 0.05]} />
            <HoloMat color="#a5f3fc" base={0.16} />
          </mesh>
        )
      })}
    </group>
  )
}

/** Achievement Arena: stadium floodlights and an animated scoreboard wall. */
function ArenaRig({ at }: { at: [number, number, number] }) {
  const bars = useRef<InstancedMesh>(null)
  useFrame((s) => {
    const m = bars.current
    if (!m) return
    for (let i = 0; i < 24; i++) {
      const h = 1 + (Math.sin(s.clock.elapsedTime * 1.4 + i * 0.7) + 1) * 2.2
      dummy.position.set((i - 11.5) * 0.9, h / 2, 0)
      dummy.scale.set(0.6, h, 0.2)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group position={at}>
      <mesh position={[0, 4.5, -22]}><boxGeometry args={[24, 9, 0.5]} /><meshStandardMaterial color="#071326" metalness={0.7} roughness={0.32} /></mesh>
      <instancedMesh ref={bars} args={[undefined, undefined, 24]} position={[0, 0.3, -21.6]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#7dd3fc" />
      </instancedMesh>
      {[-20, -7, 7, 20].map((x) => (
        <group key={x} position={[x, 0, -20]}>
          <mesh position={[0, 7, 0]}><cylinderGeometry args={[0.2, 0.3, 14, 8]} /><meshStandardMaterial color="#0f2347" /></mesh>
          <mesh position={[0, 7.2, 5]} rotation={[0.45, 0, 0]}><coneGeometry args={[3.2, 14, 24, 1, true]} /><meshBasicMaterial color="#7dd3fc" transparent opacity={0.07} depthWrite={false} /></mesh>
          <mesh position={[0, 14.2, 0]}><sphereGeometry args={[0.5, 10, 10]} /><meshBasicMaterial color="#e0f2fe" /></mesh>
        </group>
      ))}
      {/* podium */}
      {[[-3.4, 1.0], [0, 1.6], [3.4, 0.7]].map(([x, h], i) => (
        <mesh key={i} position={[x as number, (h as number) / 2, -9.5]}><boxGeometry args={[3, h as number, 3]} /><meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} emissive={i === 0 ? '#38bdf8' : '#0b1a33'} emissiveIntensity={0.4} /></mesh>
      ))}
    </group>
  )
}

/** Connection Portal: a vast gateway ring with an energised core and antenna array. */
function Gateway({ at }: { at: [number, number, number] }) {
  const ring = useRef<Group>(null)
  const tips = useRef<InstancedMesh>(null)
  useFrame((s, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.5
    const m = tips.current
    if (!m) return
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const k = 0.5 + 0.5 * Math.max(0, Math.sin(s.clock.elapsedTime * 2.4 - i))
      dummy.position.set(Math.cos(a) * 21, 13, Math.sin(a) * 21)
      dummy.scale.setScalar(0.4 + k * 0.5)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group position={at}>
      <group position={[0, 9, -16]}>
        <mesh><torusGeometry args={[8, 0.45, 16, 90]} /><meshStandardMaterial color="#0f2a40" emissive="#2dd4bf" emissiveIntensity={0.5} metalness={0.7} roughness={0.32} /></mesh>
        <group ref={ring}>
          <mesh><torusGeometry args={[6.4, 0.08, 8, 90]} /><meshBasicMaterial color="#99f6e4" /></mesh>
          <mesh><torusGeometry args={[4.6, 0.06, 8, 70]} /><meshBasicMaterial color="#2dd4bf" /></mesh>
        </group>
        <mesh><circleGeometry args={[6.2, 48]} /><meshBasicMaterial color="#2dd4bf" transparent opacity={0.12} /></mesh>
      </group>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2
        return <mesh key={i} position={[Math.cos(a) * 21, 6.5, Math.sin(a) * 21]}><cylinderGeometry args={[0.12, 0.25, 13, 6]} /><meshStandardMaterial color="#10243f" metalness={0.7} roughness={0.32} /></mesh>
      })}
      <instancedMesh ref={tips} args={[undefined, undefined, 8]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial color="#5eead4" />
      </instancedMesh>
    </group>
  )
}

/** AI Core: orbiting data rings and light pillars around the reactor. */
function CoreRings({ at }: { at: [number, number, number] }) {
  const g = useRef<Group>(null)
  useFrame((s, dt) => {
    if (!g.current) return
    g.current.children.forEach((c, i) => { c.rotation.y += dt * (0.3 + i * 0.12) * (i % 2 ? -1 : 1) })
    g.current.position.y = 4.2 + Math.sin(s.clock.elapsedTime * 0.8) * 0.15
  })
  return (
    <group position={[at[0], 0, at[2]]}>
      <group ref={g} position={[0, 4.2, 0]}>
        {[4.6, 5.6, 6.8].map((r, i) => (
          <group key={r} rotation={[Math.PI / 2 + i * 0.35, 0, i * 0.4]}>
            <mesh><torusGeometry args={[r, 0.04, 6, 100]} /><meshBasicMaterial color={i === 1 ? '#e0f2fe' : '#22d3ee'} transparent opacity={0.7} /></mesh>
            <mesh position={[r, 0, 0]}><sphereGeometry args={[0.2, 8, 8]} /><meshBasicMaterial color="#a5f3fc" /></mesh>
          </group>
        ))}
      </group>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <group key={i} position={[Math.cos(a) * 9, 0, Math.sin(a) * 9]}>
            <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.08, 0.08, 6, 6]} /><meshBasicMaterial color="#22d3ee" transparent opacity={0.35} /></mesh>
            <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.7, 0.9, 0.6, 12]} /><meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} /></mesh>
          </group>
        )
      })}
    </group>
  )
}

export default function ZoneSets() {
  const c = zones.map((_, i) => zoneCenter(i))
  return (
    <group>
      <CoreRings at={[c[0][0], 0, c[0][1]]} />
      <NeuralGraph at={[c[1][0], 12, c[1][1]]} />
      <RoboticArm pos={[c[2][0] - 17, 0, c[2][1] - 15]} phase={0} />
      <RoboticArm pos={[c[2][0] + 17, 0, c[2][1] - 15]} phase={2.2} />
      <Conveyor at={[c[2][0], 0, c[2][1] - 21.5]} />
      <FloatingPages at={[c[3][0], 0, c[3][1]]} />
      <ArenaRig at={[c[4][0], 0, c[4][1]]} />
      <Gateway at={[c[5][0], 0, c[5][1]]} />
    </group>
  )
}
