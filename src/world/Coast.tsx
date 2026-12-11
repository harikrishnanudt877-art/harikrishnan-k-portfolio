import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DoubleSide, Vector2, Vector3 } from 'three'
import { climate } from './LiveWorld'
import { player } from '../state/engine'
import { useStore } from '../state/store'

const vertex = `
varying vec3 surface;
void main(){
  surface = (modelMatrix * vec4(position,1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(surface,1.);
}`
const fragment = `
varying vec3 surface;
uniform float time, rain, wake;
uniform vec2 craft;
uniform vec3 sunlight;
void main(){
  vec2 p=surface.xz;
  float a=dot(p,vec2(.16,.11))+time;
  float b=dot(p,vec2(-.23,.31))-time*1.37;
  vec2 slope=vec2(.08*cos(a)-.06*cos(b),.06*cos(a)+.09*cos(b));
  vec2 cell=fract(p*.78)-.5;
  float seed=fract(sin(dot(floor(p*.78),vec2(31.17,78.23)))*4375.5);
  float phase=fract(time*1.5+seed);
  slope+=rain*.16*normalize(cell+.001)*exp(-26.*abs(length(cell)-phase*.5))*(1.-phase);
  float dist=distance(p,craft);
  slope+=wake*.12*cos(dist*2.-time*5.)*exp(-dist*.12)*normalize(p-craft+.001);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 eye=normalize(cameraPosition-surface);
  float fresnel=pow(1.-max(dot(eye,n),0.),3.);
  float glint=pow(max(dot(reflect(-sunlight,n),eye),0.),55.);
  vec3 water=mix(vec3(.013,.073,.09),vec3(.12,.24,.30),fresnel);
  water+=vec3(.95,.55,.28)*glint*smoothstep(-.1,.2,sunlight.y);
  float haze=smoothstep(100.,390.,distance(cameraPosition,surface));
  gl_FragColor=vec4(mix(water,vec3(.048,.11,.17),haze),1.);
}`

function ridge() {
  const vertices: number[] = []
  const indices: number[] = []
  const sectors = 192
  for (let i=0; i<=sectors; i++) {
    const a = i / sectors * Math.PI * 2
    const peak = 12 + 26*Math.abs(Math.sin(a*3+.8)*Math.cos(a*7)) + 9*Math.sin(a*23) + 4*Math.sin(a*49)
    for (let j=0; j<4; j++) {
      const radius = 189 + j*24 + 8*Math.sin(a*13+j)
      const height = [-9,peak*.38,peak,-12][j]
      vertices.push(Math.cos(a)*radius,height,Math.sin(a)*radius)
    }
    if (i<sectors) for(let j=0;j<3;j++){
      const k=i*4+j
      indices.push(k,k+4,k+1,k+1,k+4,k+5)
    }
  }
  return { vertices:new Float32Array(vertices), indices:new Uint16Array(indices) }
}

export default function Coast() {
  const terrain=useMemo(ridge,[])
  const uniforms=useMemo(()=>({time:{value:0},rain:{value:0},wake:{value:0},craft:{value:new Vector2()},sunlight:{value:new Vector3()}}),[])
  const color=useMemo(()=>new Color('#486779'),[])
  useFrame(()=>{
    const phase=climate.time*Math.PI/66+.15
    uniforms.time.value=climate.time
    uniforms.rain.value=climate.rain
    uniforms.sunlight.value.set(85*Math.cos(phase),90*climate.sun,32).normalize()
    uniforms.craft.value.set(player.pos.x,player.pos.z)
    uniforms.wake.value=useStore.getState().driving ? Math.min(1,player.speed/12) : 0
  })
  return <>
    <mesh position={[0,-3,0]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[820,820]}/>
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms}/>
    </mesh>
    <mesh>
      <bufferGeometry onUpdate={g=>g.computeVertexNormals()}>
        <bufferAttribute attach="attributes-position" args={[terrain.vertices,3]}/>
        <bufferAttribute attach="index" args={[terrain.indices,1]}/>
      </bufferGeometry>
      <meshStandardMaterial color={color} flatShading roughness={.94} side={DoubleSide}/>
    </mesh>
  </>
}
