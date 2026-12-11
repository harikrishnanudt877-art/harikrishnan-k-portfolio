import { useEffect, useRef, useState } from 'react'
import RAPIER from '@dimforge/rapier3d-compat'
import { useStore } from '../state/store'

import { physicsReady as physics } from '../state/physics'
const barriers = [
  [8, 0.3, 8, 0.3], [0.2, 5, 0.2, 5], [15.8, 5, 0.2, 5],
  [8, 2.1, 0.36, 1.5], [13, 1, 1.4, 0.35],
  [11.7, 1.4, 0.14, 0.55], [14.3, 1.4, 0.14, 0.55]
]
let rewarded = false

export default function Relay() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [angle, setAngle] = useState(48)
  const [power, setPower] = useState(11)
  const [shot, setShot] = useState(0)
  const [status, setStatus] = useState('Set the launch angle and power.')
  const aim = useRef({ angle, power, shot })
  aim.current = { angle, power, shot }
  useEffect(() => {
    let disposed = false, frame = 0
    let world: InstanceType<typeof RAPIER.World> | undefined
    physics.then(() => {
      const ctx = canvas.current?.getContext('2d')
      if (disposed || !ctx) return
      const sim = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
      world = sim
      sim.timestep = 1 / 60
      for (const [x,y,w,h] of barriers) sim.createCollider(RAPIER.ColliderDesc.cuboid(w,h,1).setTranslation(x,y,0))
      const body = sim.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(1.6,1.35,0).enabledTranslations(true,true,false))
      sim.createCollider(RAPIER.ColliderDesc.ball(0.32).setRestitution(0.32).setFriction(0.7),body)
      let last = performance.now(), debt = 0, seen = 0, flying = false, age = 0
      const trail: {x:number;y:number}[] = []
      const tick = (now: number) => {
        const cmd = aim.current
        const a = cmd.angle * Math.PI / 180
        if (cmd.shot !== seen) {
          seen = cmd.shot; age = 0; flying = true; trail.length = 0
          body.setTranslation({x:1.6,y:1.35,z:0},true)
          body.setLinvel({x:Math.cos(a)*cmd.power,y:Math.sin(a)*cmd.power,z:0},true)
          setStatus('Cell in flight…')
        }
        debt += Math.min((now-last)/1000,0.08); last = now
        while (debt >= sim.timestep) {
          debt -= sim.timestep
          if (flying) {
            sim.step(); age += sim.timestep
            const pos = body.translation(), vel = body.linvel()
            if (age > 0.5 && Math.hypot(vel.x,vel.y) < 0.35 || age > 9) {
              flying = false
              if (pos.x > 11.85 && pos.x < 14.15 && pos.y > 1.3 && pos.y < 2.1) {
                setStatus('Relay online. Energy cell received!')
                if (!rewarded) { rewarded = true; useStore.getState().addXp(25) }
              } else setStatus('Missed the receiver. Adjust the arc and launch again.')
            }
          }
        }
        const pos = body.translation()
        if (flying) { trail.push({x:pos.x,y:pos.y}); if (trail.length > 38) trail.shift() }
        ctx.setTransform(40,0,0,-40,0,360)
        ctx.fillStyle='#081626'; ctx.fillRect(0,0,16,9)
        ctx.strokeStyle='#183145'; ctx.lineWidth=.025
        ctx.beginPath()
        for(let x=0;x<16;x++) {ctx.moveTo(x,0);ctx.lineTo(x,9)}
        for(let y=0;y<9;y++) {ctx.moveTo(0,y);ctx.lineTo(16,y)}
        ctx.stroke()
        barriers.forEach(([x,y,w,h],i)=>{ctx.fillStyle=i>=4?'#58c9aa':'#486580';ctx.fillRect(x-w,y-h,w*2,h*2)})
        ctx.strokeStyle='#76deff';ctx.lineWidth=.14;ctx.beginPath();ctx.moveTo(1.6,1.35);ctx.lineTo(1.6+1.3*Math.cos(a),1.35+1.3*Math.sin(a));ctx.stroke()
        ctx.strokeStyle='#ffad64';ctx.lineWidth=.06;ctx.beginPath();trail.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke()
        ctx.fillStyle='#ffe3a8';ctx.beginPath();ctx.arc(pos.x,pos.y,.32,0,Math.PI*2);ctx.fill()
        frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
    }).catch(()=>{if(!disposed)setStatus('Physics could not start. Close and reopen this challenge to retry.')})
    return ()=>{disposed=true;cancelAnimationFrame(frame);world?.free()}
  },[])
  return <div className="demo">
    <canvas ref={canvas} width={640} height={360} className="demo-svg" aria-label="Launch pad on the left, barrier in the middle, green receiver on the right" />
    <label className="demo-slide">Angle {angle}°<input type="range" min="25" max="70" value={angle} onChange={e=>setAngle(+e.target.value)} /></label>
    <label className="demo-slide">Power {power} m/s<input type="range" min="8" max="16" step=".25" value={power} onChange={e=>setPower(+e.target.value)} /></label>
    <button className="btn" onClick={()=>setShot(v=>v+1)}>Launch cell</button>
    <p aria-live="polite">{status}</p>
  </div>
}
