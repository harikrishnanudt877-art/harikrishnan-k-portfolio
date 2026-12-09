import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Mesh, MeshBasicMaterial } from 'three'
import { bursts, player } from '../state/engine'
import { useStore } from '../state/store'
import { pads, skyOrbs } from './pads'

const KIND_COLOR = { dash: '#22d3ee', jump: '#bfdbfe', pad: '#fbbf24', sky: '#fde047' } as const
const N_RING = 10

/** Jump pads, bonus sky orbs, and the expanding rings for dash / double jump / pad / orb bursts. Nexus only. */
export default function MoveFX() {
  const inNexus = useStore((s) => s.world === null)
  const sky = useStore((s) => s.sky)
  const rings = useRef<(Mesh | null)[]>([])
  const orbRefs = useRef<(Group | null)[]>([])
  const padRefs = useRef<(Mesh | null)[]>([])
  const glide = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const now = performance.now()
    const t = clock.elapsedTime
    // bursts
    for (let i = bursts.length - 1; i >= 0; i--) if (now - bursts[i].t0 > 650) bursts.splice(i, 1)
    for (let i = 0; i < N_RING; i++) {
      const m = rings.current[i]
      if (!m) continue
      const b = bursts[i]
      if (!b) { m.visible = false; continue }
      const age = (now - b.t0) / 650
      m.visible = true
      m.position.set(b.x, b.y, b.z)
      m.scale.setScalar(0.4 + age * (b.kind === 'pad' ? 6 : b.kind === 'sky' ? 4 : 3))
      const mat = m.material as MeshBasicMaterial
      mat.color.set(KIND_COLOR[b.kind])
      mat.opacity = (1 - age) * 0.9
    }
    // pads pulse, orbs bob + spin
    pads.forEach((p, i) => {
      const m = padRefs.current[i]
      if (!m) return
      const near = Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 6
      ;(m.material as MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3 + i) * 0.2 + (near ? 0.2 : 0)
      m.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.05)
    })
    skyOrbs.forEach((o, i) => {
      const g = orbRefs.current[i]
      if (!g) return
      g.position.y = o.y + Math.sin(t * 1.6 + i) * 0.35
      g.rotation.y = t * 1.2 + i
    })
    // soft ring under the player while gliding
    const gl = glide.current
    if (gl) {
      gl.visible = player.gliding
      if (player.gliding) { gl.position.set(player.pos.x, player.pos.y + 0.9, player.pos.z); gl.rotation.z = t * 6 }
    }
  })

  return (
    <group>
      {Array.from({ length: N_RING }, (_, i) => (
        <mesh key={i} ref={(el) => { rings.current[i] = el }} rotation={[-Math.PI / 2, 0, 0]} visible={false} frustumCulled={false}>
          <torusGeometry args={[1, 0.05, 8, 48]} />
          <meshBasicMaterial transparent toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh ref={glide} rotation={[-Math.PI / 2, 0, 0]} visible={false} frustumCulled={false}>
        <torusGeometry args={[0.9, 0.04, 6, 32]} />
        <meshBasicMaterial color="#a5f3fc" transparent opacity={0.7} toneMapped={false} depthWrite={false} />
      </mesh>
      {inNexus && pads.map((p, i) => (
        <group key={p.id} position={[p.x, 0.04, p.z]}>
          <mesh ref={(el) => { padRefs.current[i] = el }} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.55, 1.5, 40]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.7} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <circleGeometry args={[0.5, 24]} />
            <meshBasicMaterial color="#fff7d6" toneMapped={false} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[0, 0.5 + k * 0.55, 0]} rotation={[0, 0, 0]}>
              <coneGeometry args={[0.32 - k * 0.07, 0.34, 4]} />
              <meshBasicMaterial color="#fde68a" transparent opacity={0.75 - k * 0.2} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {inNexus && skyOrbs.map((o, i) => (
        <group key={o.id} ref={(el) => { orbRefs.current[i] = el }} position={[o.x, o.y, o.z]} visible={!sky.includes(o.id)}>
          <mesh>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshBasicMaterial color="#fde047" toneMapped={false} />
          </mesh>
          <mesh scale={1.8}>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.22} wireframe toneMapped={false} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
