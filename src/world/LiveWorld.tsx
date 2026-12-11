import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DirectionalLight, Group, LineSegments, LineBasicMaterial, MathUtils } from 'three'
import { Html } from '@react-three/drei'
import { sfx } from '../state/audio'
import { player } from '../state/engine'
import { useStore } from '../state/store'
import { zoneCenter } from './layout'
import { openPanel } from '../state/actions'
import { worlds } from './universe'

export const climate = { time: 0, sun: 0.2, rain: 0, wind: 0 }

export function Weather() {
  const sun = useRef<DirectionalLight>(null)
  const drops = useRef<LineSegments>(null)
  const mist = useRef<LineBasicMaterial>(null)
  const quality = useStore(s => s.quality)
  const positions = useMemo(() => {
    const count = quality === 'high' ? 260 : 80
    const vertices = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) {
      const x = Math.random()*44-22, y=Math.random()*20, z=Math.random()*44-22
      vertices.set([x,y,z,x+0.14,y-0.85,z],i*6)
    }
    return vertices
  },[quality])
  useFrame((_,delta) => {
    const dt = Math.min(delta,0.1)
    const state = useStore.getState()
    const t = climate.time += dt
    const phase = t * Math.PI / 66 + 0.15
    climate.sun = Math.sin(phase)
    const front = Math.sin(t * 0.086 - 1) + 0.2 * Math.sin(t * 0.19)
    const wet = state.world === 4 || state.transitOn ? 0 : MathUtils.smoothstep(front,-0.3,0.75)
    climate.rain = MathUtils.damp(climate.rain,wet,1.8,dt)
    climate.wind = climate.rain * (1.8 + Math.sin(t * 0.7))
    if (sun.current) {
      sun.current.visible = !state.transitOn
      sun.current.position.set(85*Math.cos(phase),90*Math.max(0.06,climate.sun),32)
      sun.current.intensity = (0.25 + 2.2*Math.max(0,climate.sun))*(1-climate.rain*0.48)
      sun.current.color.setHSL(0.065+Math.max(0,climate.sun)*0.043,0.58,0.72+0.18*Math.max(0,climate.sun))
    }
    if (!drops.current || !mist.current) return
    drops.current.visible = climate.rain>0.015 && state.mode==='play' && !state.transitOn && !state.warping
    if (!drops.current.visible) return
    drops.current.position.set(player.pos.x,player.pos.y,player.pos.z)
    mist.current.opacity = climate.rain*(state.reduced?0.16:0.45)
    for(let i=0;i<positions.length;i+=6) {
      positions[i+1] -= dt*17
      if(positions[i+1]<0) positions[i+1]+=20
      positions[i] += dt*climate.wind
      if(positions[i]>22) positions[i]-=44
      positions[i+3]=positions[i]-0.055*climate.wind
      positions[i+4]=positions[i+1]+0.85
    }
    drops.current.geometry.attributes.position.needsUpdate=true
  },-1)
  return <>
    <directionalLight ref={sun}/>
    <lineSegments ref={drops} frustumCulled={false} visible={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry>
      <lineBasicMaterial ref={mist} transparent color="#b2daed" depthWrite={false}/>
    </lineSegments>
  </>
}

const stops = ['p-waste','p-drowsy','p-campus','p-esim','relay','p-hydro']
export function Courier() {
  const group=useRef<Group>(null)
  const rotor=useRef<Group>(null)
  const label=useRef<HTMLButtonElement>(null)
  const path=useRef(0)
  const zone=useStore(s=>s.zone)
  const world=useStore(s=>s.world)
  const [cx,cz]=world===null?zoneCenter(zone):[worlds[world].cx,worlds[world].cz]
  const id=stops[zone]
  const inspect=()=>{ const s=useStore.getState(); if(s.mode==='play'&&!s.warping&&!s.cinematic&&!s.panelId&&!s.logOpen&&!s.helpOpen)openPanel(id) }
  useFrame((_,delta)=>{
    if(!group.current)return
    const t=climate.time, a=path.current
    const x=cx+Math.cos(a)*8,z=cz+Math.sin(a)*8
    const near=Math.hypot(player.pos.x-x,player.pos.z-z)<5
    if(!near)path.current+=Math.min(delta,0.1)*0.32
    group.current.position.set(x,2.2+0.18*Math.sin(t*2)+0.04*climate.wind,z)
    group.current.rotation.y=near?Math.atan2(player.pos.x-x,player.pos.z-z):-a
    if(rotor.current)rotor.current.rotation.y=t*6
    if(label.current)label.current.hidden=!near
  })
  return <group ref={group}>
    <group onClick={e=>{e.stopPropagation(); if(group.current && Math.hypot(player.pos.x-group.current.position.x,player.pos.z-group.current.position.z)<5)inspect()}}>
      <mesh scale={[1,.68,.8]}><icosahedronGeometry args={[.78,1]}/><meshStandardMaterial color="#c4d8df" metalness={.78} roughness={.26}/></mesh>
      <mesh position={[0,.04,.55]}><sphereGeometry args={[.22,12,8]}/><meshBasicMaterial color="#65ffda"/></mesh>
      <group ref={rotor}>{[-1,1].map(side=><mesh key={side} rotation={[Math.PI/2,0,0]} position={[side*.84,.13,0]}><torusGeometry args={[.37,.055,5,20]}/><meshBasicMaterial color="#ffb568"/></mesh>)}</group>
    </group>
    <Html center position={[0,1.1,0]} zIndexRange={[5,0]}><button hidden ref={label} data-nodrag className="chip" onClick={inspect}>{id==='relay'?'Courier · Relay challenge':'Courier · Try a project'}</button></Html>
  </group>
}

export function Skimmer() {
  const rig=useRef<Group>(null)
  const exhaust = useRef<Group>(null)
  const motorTime = useRef(0)
  const lastHeading = useRef(player.heading)
  const suspension = useRef({ height: 0.48, velocity: 0 })
  useFrame(({clock},delta)=>{
    if(!rig.current)return
    const dt = Math.min(delta, 1/30)
    motorTime.current+=dt
    if(motorTime.current>=.28){motorTime.current=0;sfx.motor('land',player.speed/24)}
    const spring = suspension.current
    const lift = player.pos.y + 0.48 + 0.05 * Math.sin(clock.elapsedTime * 6)
    if (Math.abs(lift - spring.height) > 3) { spring.height = lift; spring.velocity = 0 }
    spring.velocity += ((lift - spring.height) * 105 - spring.velocity * 15) * dt
    spring.height += spring.velocity * dt
    rig.current.position.y = Math.max(player.pos.y + 0.24, spring.height)
    rig.current.rotation.x=-player.speed*.004
    const turn = MathUtils.euclideanModulo(player.heading - lastHeading.current + Math.PI, 2*Math.PI) - Math.PI
    lastHeading.current = player.heading
    const bank = MathUtils.clamp(turn / Math.max(delta,.001),-2,2) * Math.min(player.speed/20,1) * .22
    rig.current.rotation.z = MathUtils.damp(rig.current.rotation.z, bank + Math.sin(clock.elapsedTime*2)*climate.wind*.018, 6, dt)
    if (exhaust.current) exhaust.current.scale.z = .3 + player.speed*.065
  })
  return <group ref={rig}>
    <group ref={exhaust} position={[0,-.05,-1.12]}>
      {[-1,1].map(side=><mesh key={side} position={[side*.75,0,-.42]} rotation={[-Math.PI/2,0,0]}>
        <coneGeometry args={[.13,.84,10]}/><meshBasicMaterial color="#70e8ff" transparent opacity={.68} depthWrite={false}/>
      </mesh>)}
    </group>
    <mesh scale={[.85,.32,1.65]}><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#da9c65" roughness={.26} metalness={.72}/></mesh>
    <mesh position={[0,.27,-.05]} scale={[.51,.29,.8]}><sphereGeometry args={[1,16,10]}/><meshStandardMaterial color="#284b6b" metalness={.85} roughness={.16}/></mesh>
    {[-1,1].map(side=><group key={side} position={[side*.75,-.05,-.22]}>
      <mesh scale={[.24,.2,1]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#334c65" metalness={.8} roughness={.32}/></mesh>
      <mesh position={[0,0,-.88]} scale={[.15,.12,.35]}><sphereGeometry args={[1,10,6]}/><meshBasicMaterial color="#6deeff"/></mesh>
    </group>)}
  </group>
}
