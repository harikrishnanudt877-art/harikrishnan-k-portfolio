import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { player } from '../state/engine'
import { useStore } from '../state/store'
import { THEMES, type Theme } from '../state/transit'
import { travelWorld } from '../state/actions'
import { worlds } from './universe'
import { zoneCenter } from './layout'

const bays: {theme:Theme;color:string}[]=[
  {theme:'land',color:'#ffad73'},{theme:'ocean',color:'#65eadc'},{theme:'sky',color:'#bed1ff'}
]

export default function MotorPool(){
  const world=useStore(s=>s.world)
  const [cx,cz]=world===null?zoneCenter(0):[worlds[world].cx,worlds[world].cz]
  const [near,setNear]=useState(-1)
  const last=useRef(-1)
  useFrame(()=>{
    const s=useStore.getState()
    let n=-1
    if(!s.warping&&!s.cinematic&&!s.panelId&&!s.helpOpen&&!s.logOpen){
      for(let i=0;i<bays.length;i++){
        if(Math.hypot(cx+(i-1)*5-player.pos.x,cz+17-player.pos.z)<3.7)n=i
      }
    }
    if(n!==last.current){last.current=n;setNear(n)}
  })
  function board(i:number){
    if(last.current===i)travelWorld(world===null?5:null,bays[i].theme)
  }
  return <group position={[cx,0,cz+17]}>
    {bays.map(({theme,color},i)=><group key={theme} position={[(i-1)*5,0,0]} onClick={e=>{e.stopPropagation();board(i)}}>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,.06,0]}><ringGeometry args={[1.8,1.92,30]}/><meshBasicMaterial color={color}/></mesh>
      <group position={[0,.69,0]}>
        <mesh scale={[.8,.46,1.6]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color={color} metalness={.44} roughness={.28}/></mesh>
        <mesh position={[0,.35,.24]} scale={[.48,.29,.72]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#162f50"/></mesh>
        {theme==='sky' && <mesh scale={[1.85,.13,1.05]}><octahedronGeometry/><meshStandardMaterial color={color}/></mesh>}
        {theme==='ocean' && <mesh position={[0,.55,-.48]}><boxGeometry args={[.26,.55,.4]}/><meshStandardMaterial color={color}/></mesh>}
        {theme==='land' && [-1,1].map(side=><mesh key={side} position={[side*.68,-.25,0]}><boxGeometry args={[.32,.32,2.4]}/><meshStandardMaterial color="#304358"/></mesh>)}
      </group>
      {near===i && <Html center position={[0,2.6,0]} zIndexRange={[8,0]}><button className="chip" data-nodrag onClick={()=>board(i)}>Board {THEMES[theme].vehicle} · {world===null?'Tidal Observatory':'Nexus'}</button></Html>}
    </group>)}
  </group>
}
