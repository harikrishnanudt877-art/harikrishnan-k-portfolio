import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Stars } from '@react-three/drei'
import * as THREE from 'three'
import Effects from '../world/Effects'
import { useStore } from '../state/store'
import Builder3D from './Builder3D'
import Gate3D from './Gate3D'
import Hero3D from './Hero3D'
import Mind3D from './Mind3D'
import { Mount } from './kit'
import { CH, keys, tl } from './timeline'

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Scroll-driven cinematic camera: dwells on each key, glides between them, FOV punches with speed. */
/** Keeps the frame rate up: lowers the render resolution when frames get slow, raises it again when there is headroom. */
function AutoDpr() {
  const setDpr = useThree((s) => s.setDpr)
  const st = useRef({ t: 0, n: 0, dpr: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, 1.6) })
  useFrame((_, dt) => {
    const a = st.current
    a.t += dt; a.n++
    if (a.t < 1.2) return
    const fps = a.n / a.t
    a.t = 0; a.n = 0
    const { touch, quality } = useStore.getState()
    const max = Math.min(window.devicePixelRatio, touch || quality !== 'high' ? 1 : 1.6)
    if (fps < 42 && a.dpr > 0.75) { a.dpr = Math.max(0.75, a.dpr - 0.25); setDpr(a.dpr) }
    else if (fps > 57 && a.dpr < max) { a.dpr = Math.min(max, a.dpr + 0.1); setDpr(a.dpr) }
  })
  return null
}

function Rig() {
  const reduced = useStore((s) => s.reduced)
  const v = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), tmp: new THREE.Vector3(), mx: 0, my: 0 }), [])
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  const size = useThree((s) => s.size)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    tl.p += (tl.target - tl.p) * (1 - Math.exp(-dt * (reduced ? 14 : 6.5)))
    tl.intro = Math.min(1, tl.intro + dt / (reduced ? 0.05 : 4.2))
    let i = keys.length - 2
    for (let j = 0; j < keys.length - 1; j++) if (tl.p < keys[j + 1].p) { i = j; break }
    const a = keys[i], b = keys[i + 1]
    const e = smoother(THREE.MathUtils.clamp((tl.p - a.p) / (b.p - a.p), 0, 1))
    v.pos.set(...a.pos).lerp(v.tmp.set(...b.pos), e)
    v.look.set(...a.look).lerp(v.tmp.set(...b.look), e)
    if (!reduced) {
      const arc = Math.sin(Math.PI*e)
      const dx = b.pos[0]-a.pos[0], dz=b.pos[2]-a.pos[2]
      const span=Math.max(1,Math.hypot(dx,dz))
      const sweep=arc*Math.min(span*.14,8)
      v.pos.x+=dz/span*sweep; v.pos.z-=dx/span*sweep
      v.pos.y+=arc*Math.min(4,span*.08)
    }
    const ie = 1 - (1 - Math.pow(1 - tl.intro, 3)) // 1 → 0 over the intro
    v.pos.z += ie * 60; v.pos.y += ie * 24
    const k = 1 - Math.exp(-dt * 3); v.mx += (tl.mx - v.mx) * k; v.my += (tl.my - v.my) * k
    if (!reduced) { v.pos.x += Math.sin(t * 0.35) * 0.25 + v.mx * 1.4; v.pos.y += Math.cos(t * 0.3) * 0.15 + v.my * 0.7 }
    // desktop: slide the frame so the 3D subject sits to the right of the text panel
    const side = aspect > 1.15 ? THREE.MathUtils.lerp(11, 6.5, THREE.MathUtils.smoothstep(tl.p, 0.15, 0.26)) : 0
    if (side) { v.tmp.copy(v.look).sub(v.pos); v.tmp.set(-v.tmp.z, 0, v.tmp.x).normalize().multiplyScalar(side); v.pos.sub(v.tmp); v.look.sub(v.tmp) }
    camera.position.copy(v.pos); camera.lookAt(v.look)
    // phones / portrait: wider FOV so subjects fit the narrow screen, and shift the picture UP so the 3D scene sits above the bottom text sheet
    const portrait = aspect <= 1.15
    const fov = 48 + (portrait ? 14 : 0) + (reduced ? 0 : Math.min(Math.abs(tl.target - tl.p) * 70, 14)) - ie * 10
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix() }
    if (portrait) camera.setViewOffset(size.width, size.height, 0, size.height * 0.2, size.width, size.height)
    else if (camera.view && camera.view.enabled) { camera.view.enabled = false; camera.updateProjectionMatrix() }
  })
  return null
}

export default function RecruiterScene({ mindStep, rings, station }: { mindStep: number; rings: number[]; station: number }) {
  const q = useStore((s) => s.quality)
  return (
    <>
      <color attach="background" args={['#03060d']} />
      <fog attach="fog" args={['#03060d', 40, 330]} />
      <Environment resolution={q === 'high' ? 256 : 128} frames={1}>
        <Lightformer form="rect" intensity={1.8} position={[0, 8, 30]} scale={[70, 30, 1]} color="#b9cde0" />
        <Lightformer form="rect" intensity={8} position={[0, 14, -14]} scale={[40, 5, 1]} color="#8ce8ff" />
        <Lightformer form="rect" intensity={5} position={[-20, 6, 10]} rotation-y={Math.PI / 2} scale={[24, 5, 1]} color="#9aa8ff" />
        <Lightformer form="rect" intensity={5} position={[22, 4, 8]} rotation-y={-Math.PI / 2} scale={[24, 4, 1]} color="#ffb86b" />
        <Lightformer form="ring" intensity={4} position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={22} color="#ffffff" />
      </Environment>
      <ambientLight intensity={0.6} color="#5a7a9a" />
      <directionalLight position={[25, 40, 35]} intensity={1.7} color="#d7ebff" />
      <directionalLight position={[-30, 25, -40]} intensity={1.6} color="#7fdcff" />
      {q !== 'off' && <Stars radius={600} depth={120} count={q === 'high' ? 3500 : 1200} factor={7} fade speed={0.4} />}
      <Rig />
      <AutoDpr />
      <Mount lo={CH[0]} hi={CH[1]} m={0.08}><Hero3D /></Mount>
      <Mount lo={CH[1]} hi={CH[2]} m={0.08}><Mind3D step={mindStep} rings={rings} /></Mount>
      <Mount lo={CH[2]} hi={CH[3]} m={0.08}><Builder3D station={station} /></Mount>
      <Mount lo={CH[3]} hi={CH[4]} m={0.1}><Gate3D /></Mount>
      <Effects />
    </>
  )
}
