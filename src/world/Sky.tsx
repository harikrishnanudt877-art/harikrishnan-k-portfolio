import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, Group, Vector3 } from 'three'
import { useStore } from '../state/store'
import { climate } from './LiveWorld'
import { worlds } from './universe'

const DOME_V = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`
const DOME_F = /* glsl */ `
uniform float uTime; uniform vec3 uTint; uniform float uMix; uniform float uSun; uniform float uStorm; uniform vec3 uDirection; varying vec3 vDir;
float h3(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
void main(){
  float h = vDir.y;
  vec3 horizon = vec3(0.030,0.105,0.235);
  vec3 zenith  = vec3(0.003,0.010,0.034);
  vec3 col = mix(horizon, zenith, pow(clamp(h,0.0,1.0), 0.42));
  float n  = fbm(vDir*3.2 + vec3(uTime*0.004,0.0,0.0));
  float n2 = fbm(vDir*7.0 - vec3(4.0,1.0,2.0));
  float neb = smoothstep(0.46, 0.86, n) * smoothstep(-0.08, 0.45, h);
  col += neb * mix(vec3(0.015,0.14,0.33), vec3(0.06,0.38,0.62), n2) * 0.95;
  col += vec3(0.02,0.11,0.22) * exp(-abs(h) * 12.0);
  col = mix(col, vec3(dot(col, vec3(0.33))) * uTint * 2.2 + uTint * 0.04, uMix);
  float day = smoothstep(-0.22,0.72,uSun);
  float twilight = exp(-abs(uSun)*4.0);
  vec3 ray = normalize(vDir);
  float facing = max(dot(ray, uDirection),0.0);
  col += day * mix(vec3(0.23,0.35,0.45),vec3(0.025,0.13,0.29),smoothstep(0.0,0.9,h));
  col += twilight * exp(-abs(h)*5.5) * vec3(0.48,0.18,0.055);
  col += (pow(facing,32.0)*0.35+smoothstep(0.998,0.9997,facing))*vec3(1.0,0.73,0.36);
  col = mix(col,vec3(0.12,0.17,0.22)*(0.4+n),uStorm*0.53);
  col = max(col, vec3(0.0));
  gl_FragColor = vec4(col, 1.0);
}`

const PLANET_F = /* glsl */ `
uniform float uTime; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 L = normalize(vec3(0.6,0.5,0.7));
  float d = clamp(dot(normalize(vN), L)*0.5+0.5, 0.0, 1.0);
  float bands = 0.5 + 0.5*sin(vP.y*0.16 + sin(vP.x*0.05 + uTime*0.02)*1.4);
  vec3 base = mix(vec3(0.02,0.07,0.16), vec3(0.10,0.42,0.68), bands*0.8);
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 2.5);
  gl_FragColor = vec4(base * (0.25 + d*1.0) + vec3(0.15,0.55,0.9)*rim*0.7, 1.0);
}`
const PLANET_V = /* glsl */ `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz - modelMatrix[3].xyz; gl_Position = projectionMatrix*viewMatrix*w; }`
const RING_F = /* glsl */ `
varying vec3 vL;
void main(){
  float r = length(vL.xy);
  float t = smoothstep(150.0,160.0,r) * (1.0 - smoothstep(228.0,236.0,r));
  float b = 0.5 + 0.5*sin(r*0.55) * sin(r*0.13+1.0);
  gl_FragColor = vec4(mix(vec3(0.15,0.4,0.65), vec3(0.6,0.85,1.0), b), t * (0.18 + 0.3*b));
}`
const RING_V = /* glsl */ `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`

function haloTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  gr.addColorStop(0, 'rgba(120,200,255,0.0)'); gr.addColorStop(0.45, 'rgba(60,150,230,0.0)'); gr.addColorStop(0.62, 'rgba(70,170,255,0.35)'); gr.addColorStop(1, 'rgba(20,80,160,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256)
  return new CanvasTexture(c)
}

/** Procedural cinematic backdrop: nebula dome, a distant ringed gas giant and slow megastructure rings. */
export default function Sky() {
  const root = useRef<Group>(null)
  const mega = useRef<Group>(null)
  const { camera } = useThree()
  const domeU = useMemo(() => ({ uTime: { value: 0 }, uTint: { value: new Color('#ffffff') }, uMix: { value: 0 }, uSun: {value:0}, uStorm:{value:0}, uDirection:{value:new Vector3()} }), [])
  const tint = useMemo(() => new Color(), [])
  const planetU = useMemo(() => ({ uTime: { value: 0 } }), [])
  const halo = useMemo(haloTexture, [])
  useEffect(() => () => halo.dispose(), [halo])
  const quality = useStore(s => s.quality)
  useFrame((s, dt) => {
    root.current?.position.copy(camera.position)
    domeU.uTime.value = planetU.uTime.value = s.clock.elapsedTime
    const w = useStore.getState().world
    const phase = climate.time * Math.PI / 66 + 0.15
    domeU.uSun.value = climate.sun
    domeU.uStorm.value = climate.rain
    domeU.uDirection.value.set(85*Math.cos(phase),90*climate.sun,32).normalize()
    if (w !== null) tint.set(worlds[w].color)
    domeU.uTint.value.lerp(tint, Math.min(1, dt * 2))
    domeU.uMix.value += ((w !== null ? 0.85 : 0) - domeU.uMix.value) * Math.min(1, dt * 2)
    if (mega.current) { mega.current.rotation.y += dt * 0.05; mega.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.05) * 0.1 }
  })
  return (
    <group ref={root}>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[1000, 40, 28]} />
        <shaderMaterial uniforms={domeU} vertexShader={DOME_V} fragmentShader={quality === 'high' ? DOME_F : DOME_F.replace('i<5','i<2')} side={BackSide} depthWrite={false} fog={false} />
      </mesh>
      {/* ringed gas giant */}
      <group position={[-520, 210, -640]} rotation={[0.35, 0, -0.25]}>
        <mesh>
          <sphereGeometry args={[120, 48, 32]} />
          <shaderMaterial uniforms={planetU} vertexShader={PLANET_V} fragmentShader={PLANET_F} fog={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[150, 236, 128]} />
          <shaderMaterial vertexShader={RING_V} fragmentShader={RING_F} transparent side={DoubleSide} depthWrite={false} fog={false} />
        </mesh>
        <sprite scale={[520, 520, 1]}>
          <spriteMaterial map={halo} blending={AdditiveBlending} transparent depthWrite={false} fog={false} />
        </sprite>
      </group>
      {/* megastructure: slow gyroscope rings on the horizon */}
      <group ref={mega} position={[620, 150, 380]}>
        <mesh><torusGeometry args={[150, 2.2, 8, 140]} /><meshBasicMaterial color="#38bdf8" fog={false} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[128, 1.6, 8, 120]} /><meshBasicMaterial color="#a5f3fc" fog={false} /></mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[104, 1.2, 8, 100]} /><meshBasicMaterial color="#2563eb" fog={false} /></mesh>
        <mesh><sphereGeometry args={[16, 20, 16]} /><meshBasicMaterial color="#e0f2fe" fog={false} /></mesh>
      </group>
    </group>
  )
}
