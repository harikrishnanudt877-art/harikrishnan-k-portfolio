import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Group } from 'three'
import { useStore } from '../state/store'
import { player } from '../state/engine'
import { sfx } from '../state/audio'
import { worlds } from './universe'

const course = [[0,18],[-21,8],[-12,-18],[14,-17],[23,6],[0,18]]
export default function BuoyRun(){
  const [checkpoint,setCheckpoint]=useState(0)
  const clock=useRef(0),ring=useRef<Group>(null)
  const [x,z]=course[checkpoint]
  useFrame((_,delta)=>{
    const s=useStore.getState()
    if(s.warping || s.cinematic || s.helpOpen || s.panelId || s.logOpen) return
    if(checkpoint>0)clock.current+=Math.min(delta,.1)
    if(ring.current)ring.current.rotation.y+=delta*.75
    if(s.world===null)return
    const world=worlds[s.world]
    if(Math.hypot(player.pos.x-world.cx-x,player.pos.z-world.cz-z)>2.6)return
    if(checkpoint===course.length-1){
      const time=clock.current
      let best=time
      try { best=Math.min(time,Number(localStorage.getItem('hk-tidal-best'))||time);localStorage.setItem('hk-tidal-best',String(best)) } catch {}
      s.showToast('Circuit '+time.toFixed(1)+'s · Personal best '+best.toFixed(1)+'s','ach','Buoy run complete')
      setCheckpoint(0); clock.current=0; cooldown.current=2
    } else if(cooldown.current<=0) {
      sfx.pickup();setCheckpoint(checkpoint+1)
    }
  })
  const cooldown=useRef(0)
  useFrame((_,dt)=>{cooldown.current=Math.max(0,cooldown.current-dt)})
  return <group position={[x,1.9,z]}><group ref={ring}><mesh><torusGeometry args={[2.25,.12,6,32]}/><meshBasicMaterial color="#ffbc70"/></mesh></group>
    <Html center position={[0,3,0]} distanceFactor={14}><span className="label">{checkpoint===0?'Buoy run · cross to start':'Buoy '+checkpoint+' / 5'}</span></Html></group>
}
