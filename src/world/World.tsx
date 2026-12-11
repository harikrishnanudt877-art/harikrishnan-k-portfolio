import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Sparkles, Stars } from '@react-three/drei'
import { AdditiveBlending, Color, Fog, Group, Mesh, Scene } from 'three'
import { useStore } from '../state/store'
import Coast from './Coast'
import { climate } from './LiveWorld'
import { player } from '../state/engine'
import { gates, items, tokens, zoneCenter, zones, ZONE_R, PATH_HALF, type Item } from './layout'
import { tryOpen } from '../state/actions'
import { panels } from '../data/content'
import ZoneSets, { Hub, Skyline, Traffic } from './Environments'
import Worlds, { NexusPortals } from './Worlds'
import { worlds } from './universe'
import { HoloClock, HoloMat, IBL, Mist, Shafts, ZoneFloor } from './Atmos'

const col = (i: number) => zones[i].color

const HORIZON = new Color('#0a2750')
function Atmosphere() {
  const target = useMemo(() => new Color(), [])
  useFrame(({ scene }, dt) => {
    const z = useStore.getState().zone
    const w = useStore.getState().world
    target.set(w !== null ? worlds[w].fog : zones[z].fog).lerp(HORIZON, w !== null ? 0.08 : 0.55)
    target.lerp(HORIZON, Math.max(0, climate.sun) * 0.3)
    const s = scene as Scene
    if (!(s.background instanceof Color)) s.background = new Color('#030712')
    if (!s.fog) s.fog = new Fog('#06162e', 40, 380)
    ;(s.fog as Fog).far = 380 - 155 * climate.rain
    s.background.lerp(target, Math.min(1, dt * 2))
    ;(s.fog as Fog).color.lerp(target, Math.min(1, dt * 2))
  })
  return null
}

function Platforms() {
  const paths = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5].map((i) => {
        const [ax, az] = zoneCenter(i)
        const [bx, bz] = zoneCenter(i + 1)
        const len = Math.hypot(bx - ax, bz - az)
        return { i, x: (ax + bx) / 2, z: (az + bz) / 2, len, rot: -Math.atan2(bz - az, bx - ax) }
      }),
    [],
  )
  return (
    <group>
      {zones.map((z, i) => {
        const [x, zz] = zoneCenter(i)
        return (
          <group key={z.id} position={[x, 0, zz]}>
            <mesh position={[0, -0.25, 0]}>
              <cylinderGeometry args={[ZONE_R, ZONE_R + 0.6, 0.5, 64]} />
              <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <ringGeometry args={[ZONE_R - 0.6, ZONE_R - 0.3, 96]} />
              <meshBasicMaterial color={z.color} transparent opacity={0.7} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <ringGeometry args={[12, 12.08, 96]} />
              <meshBasicMaterial color={z.color} transparent opacity={0.18} />
            </mesh>
            <ZoneFloor i={i} />
          </group>
        )
      })}
      {paths.map((p) => (
        <group key={p.i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
          <mesh position={[0, -0.12, 0]}>
            <boxGeometry args={[p.len - 2 * (ZONE_R - 2), 0.24, PATH_HALF * 2]} />
            <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, 0.02, s * (PATH_HALF - 0.2)]}>
              <boxGeometry args={[p.len - 2 * (ZONE_R - 2), 0.04, 0.12]} />
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.6} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Gates() {
  const refs = useRef<(Group | null)[]>([])
  const labs = useRef<(HTMLDivElement | null)[]>([])
  useFrame((s) => {
    labs.current.forEach((el, i) => {
      if (el) el.style.display = Math.hypot(player.pos.x - gates[i].x, player.pos.z - gates[i].z) < 24 ? '' : 'none'
    })
    refs.current.forEach((g, i) => {
      if (g) g.rotation.z = s.clock.elapsedTime * (i % 2 ? 0.6 : -0.6)
    })
  })
  const zone = useStore((s) => s.zone)
  return (
    <group>
      {gates.map((g, i) => (
        <group key={g.id} position={[g.x, 0, g.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <circleGeometry args={[2.2, 40]} />
            <meshBasicMaterial color={col(g.to)} transparent opacity={0.16} />
          </mesh>
          <group ref={(r) => { refs.current[i] = r }} position={[0, 2.2, 0]}>
            <mesh>
              <torusGeometry args={[1.7, 0.07, 12, 56]} />
              <meshBasicMaterial color={col(g.to)} />
            </mesh>
            <mesh>
              <torusGeometry args={[1.2, 0.03, 8, 48]} />
              <meshBasicMaterial color="#e0f2fe" transparent opacity={0.6} />
            </mesh>
          </group>
          {g.from === zone && (
            <Html position={[0, 4.6, 0]} center zIndexRange={[5, 0]}>
              <div ref={(el) => { labs.current[i] = el }} className="label label-gate">{g.label}</div>
            </Html>
          )}
        </group>
      ))}
    </group>
  )
}

function Token({ id, x, z, zone }: { id: string; x: number; z: number; zone: number }) {
  const ref = useRef<Mesh>(null)
  const got = useStore((s) => s.collected.includes(id))
  useFrame((s) => {
    if (ref.current) {
      ref.current.rotation.y = s.clock.elapsedTime * 1.6
      ref.current.rotation.x = zone === 2 ? s.clock.elapsedTime : 0
      ref.current.position.y = 1.3 + Math.sin(s.clock.elapsedTime * 2 + x) * 0.18
    }
  })
  if (got) return null
  // each zone's data shards have their own silhouette
  const geo = [
    <icosahedronGeometry key="a" args={[0.42, 0]} />,
    <boxGeometry key="b" args={[0.55, 0.55, 0.55]} />,
    <torusGeometry key="c" args={[0.34, 0.12, 8, 16]} />,
    <dodecahedronGeometry key="d" args={[0.42]} />,
    <coneGeometry key="e" args={[0.4, 0.8, 4]} />,
    <torusKnotGeometry key="f" args={[0.28, 0.09, 40, 8]} />,
  ][zone]
  return (
    <group position={[x, 0, z]}>
      <mesh ref={ref}>
        {geo}
        <meshStandardMaterial color="#e0f2fe" emissive={col(zone)} emissiveIntensity={1.6} metalness={0.7} roughness={0.3} />
      </mesh>
      {/* soft glow instead of a real light: removing a light on pickup forces every lit surface to recompile (a visible freeze) */}
      <mesh position={[0, 1.3, 0]}><sphereGeometry args={[0.95, 12, 10]} /><meshBasicMaterial color={col(zone)} transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

function ItemObj({ it, active }: { it: Item; active: boolean }) {
  const near = useStore((s) => s.nearId === it.id)
  const spin = useRef<Group>(null)
  const lab = useRef<HTMLDivElement>(null)
  useFrame((s, dt) => {
    if (spin.current) spin.current.rotation.y += dt * (near ? 1.4 : 0.5)
    if (lab.current) {
      const display = near || ((player.pos.x - it.x) ** 2 + (player.pos.z - it.z) ** 2) < 484 ? '' : 'none'
      if (lab.current.style.display !== display) lab.current.style.display = display
    }
  })
  const c = col(it.zone)
  const big = it.id === 'core'
  return (
    <group position={[it.x, 0, it.z]}>
      <group
        onClick={(e) => { e.stopPropagation(); tryOpen(it.id) }}
        onPointerOver={(e) => { e.stopPropagation(); useStore.setState({ hoverId: it.id }) }}
        onPointerOut={() => useStore.setState({ hoverId: null })}
      >
        {big ? (
          <group>
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[3.4, 3.8, 0.6, 48]} />
              <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
            </mesh>
            <group ref={spin} position={[0, 4.2, 0]}>
              <mesh>
                <icosahedronGeometry args={[1.5, 2]} />
                <meshStandardMaterial color="#10244a" emissive={c} emissiveIntensity={0.9} metalness={0.7} roughness={0.32} />
              </mesh>
              <mesh>
                <icosahedronGeometry args={[2.3, 1]} />
                <HoloMat color={c} power={1.6} base={0.1} />
              </mesh>
              <mesh rotation={[Math.PI / 2.4, 0, 0]}>
                <torusGeometry args={[3.2, 0.05, 8, 80]} />
                <meshBasicMaterial color="#e0f2fe" />
              </mesh>
            </group>
            <pointLight position={[0, 4.2, 0]} color={c} intensity={30} distance={40} />
          </group>
        ) : it.id.startsWith('t-') ? (
          <group>
            <mesh position={[0, 3, 0]}>
              <boxGeometry args={[2.2, 6, 2.2]} />
              <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} emissive={c} emissiveIntensity={near ? 0.35 : 0.1} />
            </mesh>
            {[1.2, 2.4, 3.6, 4.8].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <boxGeometry args={[2.3, 0.06, 2.3]} />
                <meshBasicMaterial color={c} />
              </mesh>
            ))}
          </group>
        ) : it.id.startsWith('p-') || it.id === 'tuner' ? (
          <group>
            <mesh position={[0, 0.5, 0]}>
              <cylinderGeometry args={[1.5, 1.8, 1, 6]} />
              <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
            </mesh>
            <group ref={spin} position={[0, 2.3, 0]}>
              <mesh>
                <octahedronGeometry args={[0.9]} />
                <meshStandardMaterial color="#10244a" emissive={c} emissiveIntensity={near ? 1.4 : 0.7} metalness={0.7} roughness={0.32} />
              </mesh>
              <mesh>
                <octahedronGeometry args={[1.3]} />
                <HoloMat color={c} />
              </mesh>
            </group>
          </group>
        ) : (
          <group>
            <mesh position={[0, 0.45, 0]}>
              <cylinderGeometry args={[1.2, 1.5, 0.9, 24]} />
              <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
            </mesh>
            <group ref={spin} position={[0, 2.1, 0]}>
              <mesh>
                <boxGeometry args={[1.5, 1.0, 0.06]} />
                <meshBasicMaterial color={c} transparent opacity={near ? 0.55 : 0.28} />
              </mesh>
              <mesh>
                <boxGeometry args={[1.6, 1.1, 0.04]} />
                <meshBasicMaterial color={c} wireframe />
              </mesh>
            </group>
          </group>
        )}
      </group>
      {near && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[it.solid + 0.4, it.solid + 0.55, 48]} />
          <meshBasicMaterial color="#e0f2fe" />
        </mesh>
      )}
      {active && (
        <Html position={[0, big ? 8.5 : it.id.startsWith('t-') ? 7.4 : 4.2, 0]} center zIndexRange={[5, 0]}>
          <div ref={lab} className={`label ${near ? 'label-near' : ''}`} aria-hidden="true">
            {it.label}
            {near && <span className="label-hint">{panels[it.id]?.game ? 'Press E to play' : 'Press E'}</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

function ZoneDecor() {
  // Distinct ambient set-dressing per zone
  const [cx0, cz0] = zoneCenter(0)
  const [cx1, cz1] = zoneCenter(1)
  const [cx3, cz3] = zoneCenter(3)
  const [cx5, cz5] = zoneCenter(5)
  const [cx4, cz4] = zoneCenter(4)
  const [cx2, cz2] = zoneCenter(2)
  return (
    <group>
      {/* Neural City: skyline of slender towers around the rim */}
      {Array.from({ length: 22 }, (_, k) => {
        const a = (k / 22) * Math.PI * 2
        const h = 4 + ((k * 37) % 9)
        return (
          <mesh key={k} position={[cx1 + Math.cos(a) * 23.5, h / 2, cz1 + Math.sin(a) * 23.5]}>
            <boxGeometry args={[1.1, h, 1.1]} />
            <meshStandardMaterial color="#10244a" emissive="#38bdf8" emissiveIntensity={0.12} metalness={0.7} roughness={0.32} />
          </mesh>
        )
      })}
      {/* Academy: pillars */}
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2
        return (
          <mesh key={k} position={[cx3 + Math.cos(a) * 22, 3, cz3 + Math.sin(a) * 22]}>
            <cylinderGeometry args={[0.5, 0.6, 6, 12]} />
            <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
          </mesh>
        )
      })}
      <mesh position={[cx3, 3.2, cz3]}>
        <torusKnotGeometry args={[1.3, 0.25, 120, 14]} />
        <meshBasicMaterial color="#a5f3fc" wireframe transparent opacity={0.5} />
      </mesh>
      {/* Arena: tiered ring */}
      {[0, 1, 2].map((t) => (
        <mesh key={t} position={[cx4, t * 0.5 + 0.25, cz4]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[17 + t * 2.2, 18.8 + t * 2.2, 64]} />
          <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} emissive="#7dd3fc" emissiveIntensity={0.05 + t * 0.05} />
        </mesh>
      ))}
      {/* Connection Portal: central beacon */}
      <group position={[cx5, 0, cz5]}>
        <mesh position={[0, 3, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 12, 8]} />
          <meshBasicMaterial color="#2dd4bf" transparent opacity={0.7} />
        </mesh>
        {[2, 4, 6].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.5 + y * 0.25, 0.04, 8, 64]} />
            <meshBasicMaterial color="#2dd4bf" />
          </mesh>
        ))}
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[3.4, 3.8, 0.6, 48]} />
          <meshStandardMaterial color="#10244a" metalness={0.7} roughness={0.32} />
        </mesh>
      </group>
      {/* Core: orbiting data halo + Lab: robotic arm frame */}
      <Sparkles count={80} scale={[40, 12, 40]} position={[cx0, 6, cz0]} size={2.2} speed={0.3} color="#22d3ee" opacity={0.6} />
      <Sparkles count={60} scale={[36, 10, 36]} position={[cx2, 5, cz2]} size={2} speed={0.4} color="#60a5fa" opacity={0.5} />
      <Sparkles count={50} scale={[36, 10, 36]} position={[cx1, 6, cz1]} size={2} speed={0.4} color="#38bdf8" opacity={0.5} />
      <Sparkles count={40} scale={[36, 10, 36]} position={[cx5, 5, cz5]} size={2} speed={0.4} color="#2dd4bf" opacity={0.5} />
      <mesh position={[cx2, 9, cz2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[21, 0.12, 8, 96]} />
        <meshBasicMaterial color="#60a5fa" transparent opacity={0.5} />
      </mesh>
    </group>
  )
}

export default function World() {
  const nexus = useStore(s => s.world === null)
  const quality = useStore(s => s.quality)
  const zone = useStore((s) => s.zone)
  return (
    <>
      <Atmosphere />
      <IBL />
      <HoloClock />
      {nexus && quality === 'high' && <Shafts />}
      {quality !== 'off' && <Mist />}
      <ambientLight intensity={0.35} color="#6aa6ff" />

      <hemisphereLight args={['#4aa8ff', '#02050c', 0.45]} />
      <Stars radius={330} depth={60} count={quality === 'high' ? 2500 : 650} factor={5} fade speed={0.4} />
      <Worlds />
      {nexus && <>
      <Coast />
      <Platforms />
      <NexusPortals />
      <Gates />
      <ZoneDecor />
      <Hub />
      <Skyline />
      <Traffic />
      <ZoneSets />
      {items.map((it) => (
        <ItemObj key={it.id} it={it} active={it.zone === zone} />
      ))}
      {tokens.map((t) => (
        <Token key={t.id} id={t.id} x={t.x} z={t.z} zone={t.zone} />
      ))}
      </>}
    </>
  )
}
