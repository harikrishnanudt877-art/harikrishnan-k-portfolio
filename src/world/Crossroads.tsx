import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, CanvasTexture, Color, Group, InstancedMesh, MathUtils, Object3D, SRGBColorSpace, Vector3 } from 'three'
import { enterWorld } from '../state/actions'
import { initAudio, sfx } from '../state/audio'
import { useStore } from '../state/store'

const lanes = [
  { side: -1, name: 'GAME PORTFOLIO', color: '#84ffe6' },
  { side: 1, name: 'CINEMATIC PORTFOLIO', color: '#ffc084' }
]

function Sign({ label, width, height, color }: { label:string; width:number; height:number; color:string }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width=1536; c.height=192
    const g=c.getContext('2d')!
    g.fillStyle=color; g.font='bold 136px "Segoe UI", sans-serif'; g.textAlign='center'; g.textBaseline='middle'
    g.fillText(label,768,96,1480)
    const t=new CanvasTexture(c); t.colorSpace=SRGBColorSpace
    return t
  },[label,color])
  useEffect(()=>()=>map.dispose(),[map])
  return <mesh><planeGeometry args={[width,height]}/><meshBasicMaterial map={map} transparent depthWrite={false}/></mesh>
}

function Skyline() {
  const buildings=useRef<InstancedMesh>(null)
  useLayoutEffect(()=>{
    const o=new Object3D(), color=new Color()
    for(let i=0;i<120;i++){
      const a=i*2.39996, radius=62+(i*17%48), h=4+(i*13%28)
      o.position.set(Math.cos(a)*radius,h/2-2,Math.sin(a)*radius)
      o.rotation.y=a; o.scale.set(2+i%4,h,3+i%6); o.updateMatrix()
      buildings.current!.setMatrixAt(i,o.matrix)
      buildings.current!.setColorAt(i,color.set(i%4===0?'#865975':'#414d70'))
    }
  },[])
  return <instancedMesh ref={buildings} args={[undefined,undefined,120]}><boxGeometry/><meshStandardMaterial flatShading/></instancedMesh>
}

export default function Crossroads() {
  const car=useRef<Group>(null)
  const motorTime=useRef(0)
  const state=useRef({x:0,z:8,vx:0,vz:0,time:0,goal:0,done:false})
  const keys=useRef(new Set<string>())
  const reduced=useStore(s=>s.reduced)
  const focus=useMemo(()=>new Vector3(),[])
  const target=useMemo(()=>new Vector3(),[])
  useEffect(()=>{
    const unlock=()=>{initAudio(); sfx.chapter(0)}
    addEventListener('pointerdown',unlock,{once:true})
    const down=(e:KeyboardEvent)=>{
      if (!['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) return
      e.preventDefault(); if (!e.repeat) initAudio(); keys.current.add(e.code)
    }
    const up=(e:KeyboardEvent)=>keys.current.delete(e.code)
    const blur=()=>keys.current.clear()
    addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',blur)
    return ()=>{removeEventListener('pointerdown',unlock);removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',blur)}
  },[])
  useFrame(({camera,size},delta)=>{
    const s=state.current, k=keys.current, dt=Math.min(delta,.08)
    s.time+=dt
    const axis=Number(k.has('KeyD')||k.has('ArrowRight'))-Number(k.has('KeyA')||k.has('ArrowLeft'))
    const forward=Number(k.has('KeyS')||k.has('ArrowDown'))-Number(k.has('KeyW')||k.has('ArrowUp'))
    let dx=axis,dz=forward || (axis ? -1 : 0)
    if (s.goal && !axis && !forward) {dx=s.goal*10-s.x;dz=-7-s.z}
    else if(axis || forward) s.goal=0
    const len=Math.hypot(dx,dz)
    motorTime.current+=dt
    if(len && motorTime.current>.27){motorTime.current=0;sfx.motor('land',.8)}
    s.vx=MathUtils.damp(s.vx,len?dx/len*11:0,6,dt); s.vz=MathUtils.damp(s.vz,len?dz/len*11:0,6,dt)
    s.x=MathUtils.clamp(s.x+s.vx*dt,-17,17);s.z=MathUtils.clamp(s.z+s.vz*dt,-12,12)
    car.current!.position.set(s.x,.58+Math.sin(s.time*4)*.06,s.z)
    if(len)car.current!.rotation.y=Math.atan2(-dx,-dz)
    if(!s.done && s.z< -3 && Math.abs(s.x)>6){
      s.done=true;sfx.flyby()
      if(s.x<0)enterWorld();else useStore.getState().setMode('recruiter')
      return
    }
    const t=reduced?1:MathUtils.smootherstep(s.time,0,4.2)
    const portrait=size.width<size.height
    target.set(Math.sin(t*Math.PI)*9+s.x*.38*t,7+t*9, -22+t*(portrait?63:51)+s.z*.25*t)
    camera.position.copy(target)
    focus.set(s.x*.28*t,9.3*(1-t)+1.5*t,-36*(1-t)-3*t)
    camera.lookAt(focus)
    camera.rotateZ(reduced?0:Math.sin(t*Math.PI)*.06)
  })
  return <>
    <color attach="background" args={['#d39791']}/><fog attach="fog" args={['#ac8797',45,145]}/>
    <hemisphereLight args={['#ffefe3','#69739c',2.3]}/><directionalLight position={[-18,32,18]} intensity={2.4} color="#ffe2be"/>
    <mesh renderOrder={-10}>
      <sphereGeometry args={[440,32,18]}/>
      <shaderMaterial side={BackSide} depthWrite={false}
        vertexShader={`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec3 dir;void main(){vec3 d=normalize(dir);float h=max(0.,d.y);
          vec3 sky=mix(vec3(.83,.51,.43),vec3(.12,.18,.34),smoothstep(0.,.7,h));
          float glow=pow(max(dot(d,normalize(vec3(.32,.25,-1.))),0.),18.);
          sky+=vec3(.27,.16,.08)*glow;gl_FragColor=vec4(sky,1.);}`}/>
    </mesh>
    <Skyline/>
    <group position={[4,10,-44]} rotation={[.33,.1,-.23]}>
      <mesh scale={[1.6,.55,1]}><torusGeometry args={[17,.07,5,90]}/><meshBasicMaterial color="#ffcf9a"/></mesh>
    </group>
    <mesh position={[28,24,-87]}><sphereGeometry args={[9,32,16]}/><meshBasicMaterial color="#ffd9a3" fog={false}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]}><planeGeometry args={[350,350]}/><meshStandardMaterial color="#494052" roughness={.82}/></mesh>
    <gridHelper args={[200,50,'#96738a','#6c596e']} position={[0,.02,0]}/>
    <group position={[0,9.3,-36]}><Sign label="HARIKRISHNAN K." width={36} height={5} color="#fff1dc"/>
      <group position={[0,-3.5,0]}><Sign label="INTERACTIVE PORTFOLIO" width={16} height={1.5} color="#3d2940"/></group>
    </group>
    {lanes.map(lane=><group key={lane.side} onClick={e=>{e.stopPropagation();initAudio();state.current.goal=lane.side}}>
      <group position={[lane.side*5,.05,.5]} rotation={[0,-lane.side*.588,0]}>
        <mesh><boxGeometry args={[4,.12,20]}/><meshStandardMaterial color="#303a50"/></mesh>
        {[-1,1].map(edge=><mesh key={edge} position={[edge*1.85,.08,0]}><boxGeometry args={[.09,.04,20]}/><meshBasicMaterial color={lane.color}/></mesh>)}
      </group>
      <group position={[lane.side*10,0,-7]}>
        <mesh position={[0,3.6,0]}><boxGeometry args={[8.4,1.3,.45]}/><meshStandardMaterial color="#202535"/></mesh>
        <group position={[0,3.6,.25]}><Sign label={lane.name} width={8} height={.98} color={lane.color}/></group>
        {[-1,1].map(edge=><mesh key={edge} position={[edge*3.9,1.55,0]}><boxGeometry args={[.22,3.1,.34]}/><meshBasicMaterial color={lane.color}/></mesh>)}
        <mesh position={[0,1.7,0]}><planeGeometry args={[8,3.4]}/><meshBasicMaterial transparent opacity={.08} color={lane.color} depthWrite={false}/></mesh>
      </group>
    </group>)}
    <group ref={car}><mesh position={[0,-.50,0]} rotation={[-Math.PI/2,0,0]} scale={[1.1,1.85,1]}><circleGeometry args={[1,24]}/><meshBasicMaterial color="#1c1725" transparent opacity={.32} depthWrite={false}/></mesh><mesh scale={[1.1,.36,1.85]}><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#ff8e44" metalness={.3} roughness={.25}/></mesh>
      <mesh position={[0,.21,.16]} scale={[.68,.3,.83]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#25415d"/></mesh>
      {[-1,1].map(s=><mesh key={s} position={[s*.8,0,.3]}><boxGeometry args={[.15,.15,1.55]}/><meshBasicMaterial color="#85fff4"/></mesh>)}
    </group>
  </>
}
