import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, Group, ShaderMaterial, Vector3 } from 'three'
import { useStore } from '../state/store'

const forward = new Vector3()
const duration = 3.4
const vertexShader = `
  varying vec2 coord;
  void main() {
    coord = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const fragmentShader = `
  varying vec2 coord;
  uniform float progress;
  void main() {
    float r = length(coord);
    float a = atan(coord.y, coord.x);
    float stream = sin(a * 19.0 + progress * 5.0 + sin(a * 7.0 - progress * 8.0));
    float edge = r - 0.61 - stream * 0.009;
    float rim = exp(-abs(edge) * 120.0);
    float halo = exp(-abs(edge) * 18.0);
    float rays = pow(0.5 + 0.5 * cos(a * 51.0 + 1.7 * sin(a * 13.0)), 8.0);
    vec3 color = mix(vec3(0.11,0.73,1.0), vec3(0.78,0.42,1.0), 0.5 + 0.5*cos(a));
    float fade = smoothstep(0.0,0.18,progress) * (1.0-smoothstep(0.76,1.0,progress));
    gl_FragColor = vec4(color + vec3(rim * 0.6), fade * (rim + halo * (0.38 + rays)));
  }
`

function ArrivalGate() {
  const gate = useRef<Group>(null)
  const material = useRef<ShaderMaterial>(null)
  const elapsed = useRef(0)
  useFrame(({ camera }, delta) => {
    if (!gate.current || !material.current || elapsed.current >= duration) return
    elapsed.current += Math.min(delta, 0.08)
    const progress = Math.min(1, elapsed.current / duration)
    camera.getWorldDirection(forward)
    gate.current.position.copy(camera.position).addScaledVector(forward, 18 - 16 * progress * progress)
    gate.current.quaternion.copy(camera.quaternion)
    material.current.uniforms.progress.value = progress
    gate.current.visible = progress < 1
  })
  return <group ref={gate}><mesh renderOrder={5} frustumCulled={false}>
    <planeGeometry args={[22, 22]} />
    <shaderMaterial ref={material} uniforms={{ progress: { value: 0 } }} vertexShader={vertexShader}
      fragmentShader={fragmentShader} transparent depthWrite={false} depthTest={false}
      side={DoubleSide} blending={AdditiveBlending} />
  </mesh></group>
}

export default function Arrival() {
  const active = useStore(s => s.mode === 'play' && s.cinematic && !s.ending && !s.reduced)
  return active ? <ArrivalGate /> : null
}
