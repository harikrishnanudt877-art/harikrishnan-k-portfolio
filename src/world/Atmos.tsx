import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, RepeatWrapping, SRGBColorSpace } from 'three'
import { useStore } from '../state/store'
import { HUB_R, ZONE_R, zoneCenter, zones } from './layout'

const rand = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/* ---------- procedural textures (no downloads) ---------- */
let _floor: CanvasTexture | null = null
export function floorTexture() {
  if (_floor) return _floor
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const r = rand(97)
  g.fillStyle = '#0b1b3a'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${40 + r() * 40},${90 + r() * 60},${160 + r() * 60},${r() * 0.07})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3) }
  for (let y = 0; y < S; y += 128) for (let x = 0; x < S; x += 128) { g.fillStyle = `rgba(10,25,55,${0.25 + r() * 0.4})`; g.fillRect(x + 3, y + 3, 122, 122) }
  g.strokeStyle = 'rgba(56,189,248,0.35)'; g.lineWidth = 2
  for (let i = 0; i <= S; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke() }
  g.strokeStyle = 'rgba(56,189,248,0.12)'; g.lineWidth = 1
  for (let i = 0; i <= S; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke() }
  g.strokeStyle = 'rgba(34,211,238,0.5)'; g.lineWidth = 1.5
  for (let k = 0; k < 9; k++) {
    let x = Math.floor(r() * 4) * 128 + 64; let y = Math.floor(r() * 4) * 128 + 64
    g.beginPath(); g.moveTo(x, y)
    for (let s = 0; s < 4; s++) { if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * 32 * (1 + Math.floor(r() * 2)); else y += (r() > 0.5 ? 1 : -1) * 32 * (1 + Math.floor(r() * 2)); g.lineTo(x, y) }
    g.stroke(); g.fillStyle = '#67e8f9'; g.fillRect(x - 2, y - 2, 4, 4)
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(7, 7)
  t.anisotropy = 8
  t.colorSpace = SRGBColorSpace
  _floor = t
  return t
}

function gradientTex(stops: [number, string][], w = 4, h = 256) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, h)
  stops.forEach(([o, col]) => gr.addColorStop(o, col))
  g.fillStyle = gr; g.fillRect(0, 0, w, h)
  return new CanvasTexture(c)
}
function radialTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

/* ---------- reflective floors ---------- */
const floorProps = {
  blur: [220, 60] as [number, number],
  resolution: 512,
  mixBlur: 0.8,
  mixStrength: 2.4,
  roughness: 0.55,
  depthScale: 1,
  minDepthThreshold: 0.4,
  maxDepthThreshold: 1.4,
  color: '#7fa6e8',
  metalness: 0.5,
  mirror: 0.75,
}

export function ZoneFloor({ i }: { i: number }) {
  const active = useStore((s) => s.zone === i && !s.inHub)
  const q = useStore((s) => s.quality)
  const map = useMemo(floorTexture, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
      <circleGeometry args={[ZONE_R, 64]} />
      {active && q === 'high' ? (
        <MeshReflectorMaterial {...floorProps} map={map} />
      ) : (
        <meshStandardMaterial map={map} color="#9fb8e0" metalness={0.65} roughness={0.42} />
      )}
    </mesh>
  )
}

export function HubFloor() {
  const inHub = useStore((s) => s.inHub)
  const q = useStore((s) => s.quality)
  const map = useMemo(floorTexture, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
      <circleGeometry args={[HUB_R, 72]} />
      {inHub && q === 'high' ? (
        <MeshReflectorMaterial {...floorProps} map={map} mixStrength={2.8} />
      ) : (
        <meshStandardMaterial map={map} color="#9fb8e0" metalness={0.65} roughness={0.42} />
      )}
    </mesh>
  )
}

/* ---------- hologram shader (fresnel rim + scanlines + flicker) ---------- */
export const holoTime = { value: 0 }
const V = /* glsl */ `
varying vec3 vN; varying vec3 vW;
void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const F = /* glsl */ `
uniform float uTime; uniform vec3 uColor; uniform float uPower; uniform float uBase;
varying vec3 vN; varying vec3 vW;
void main(){
  vec3 vd = normalize(cameraPosition - vW);
  float f = pow(1.0 - abs(dot(normalize(vN), vd)), uPower);
  float scan = 0.5 + 0.5 * sin(vW.y * 16.0 - uTime * 2.4);
  float flick = 0.93 + 0.07 * sin(uTime * 41.0 + vW.x * 3.0);
  float a = (f * 1.15 + uBase + scan * 0.07) * flick;
  gl_FragColor = vec4(uColor * (0.7 + f * 1.4), clamp(a, 0.0, 1.0));
}`
export function HoloMat({ color = '#22d3ee', power = 2.2, base = 0.08 }: { color?: string; power?: number; base?: number }) {
  const u = useMemo(() => ({ uTime: holoTime, uColor: { value: new Color(color) }, uPower: { value: power }, uBase: { value: base } }), [color, power, base])
  return <shaderMaterial uniforms={u} vertexShader={V} fragmentShader={F} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} />
}

/* ---------- volumetric light shafts ---------- */
export function Shafts() {
  const alpha = useMemo(() => gradientTex([[0, '#303030'], [0.12, '#ffffff'], [1, '#000000']]), [])
  const spots = useMemo(() => {
    const s = zones.map((z, i) => { const [x, zz] = zoneCenter(i); return { x, z: zz, color: z.color, h: 60, r: 10 } })
    s.push({ x: 0, z: 0, color: '#67e8f9', h: 70, r: 12 })
    return s
  }, [])
  return (
    <group>
      {spots.map((s, i) => (
        <mesh key={i} position={[s.x, s.h / 2, s.z]}>
          <cylinderGeometry args={[s.r * 0.25, s.r, s.h, 28, 1, true]} />
          <meshBasicMaterial color={s.color} alphaMap={alpha} transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- ground mist ---------- */
export function Mist() {
  const q = useStore((s) => s.quality)
  const tex = useMemo(radialTex, [])
  const g = useRef<Group>(null)
  const puffs = useMemo(() => {
    const r = rand(33)
    const out: { x: number; y: number; z: number; s: number; rot: number; sp: number; color: string }[] = []
    const centers: [number, number, string][] = [[0, 0, '#3b82c4'], ...zones.map((z, i) => [...zoneCenter(i), z.color] as [number, number, string])]
    centers.forEach(([cx, cz, color]) => {
      for (let k = 0; k < 3; k++) out.push({ x: cx + (r() - 0.5) * 36, y: 0.7 + r() * 1.6, z: cz + (r() - 0.5) * 36, s: 26 + r() * 20, rot: r() * 6, sp: (r() - 0.5) * 0.05, color })
    })
    return out
  }, [])
  useFrame((_, dt) => { g.current?.children.forEach((c, i) => { c.rotation.z += dt * puffs[i].sp }) })
  if (q === 'off') return null
  const list = q === 'low' ? puffs.filter((_, i) => i % 2 === 0) : puffs
  return (
    <group ref={g}>
      {list.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} rotation={[-Math.PI / 2, 0, p.rot]}>
          <planeGeometry args={[p.s, p.s]} />
          <meshBasicMaterial map={tex} color={p.color} transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- image-based lighting built from procedural light panels ---------- */
export function IBL() {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.95}>
      <color attach="background" args={['#020611']} />
      <Lightformer form="rect" intensity={2.4} color="#38bdf8" position={[0, 7, -9]} scale={[22, 3, 1]} />
      <Lightformer form="rect" intensity={1.5} color="#7dd3fc" position={[-9, 3, 4]} rotation-y={Math.PI / 2} scale={[12, 4, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#2563eb" position={[9, 4, 2]} rotation-y={-Math.PI / 2} scale={[12, 5, 1]} />
      <Lightformer form="ring" intensity={2.2} color="#22d3ee" position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={9} />
      <Lightformer form="rect" intensity={0.9} color="#fbbf24" position={[6, 2, 8]} rotation-y={Math.PI} scale={[5, 2, 1]} />
    </Environment>
  )
}

export function HoloClock() {
  useFrame((s) => { holoTime.value = s.clock.elapsedTime })
  return null
}
