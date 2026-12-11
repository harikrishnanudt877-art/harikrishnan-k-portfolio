import { physicsReady } from './physics'
import type { Theme } from './transit'

export async function makeVehicle(theme: Theme, ymin:number, ymax:number, x:number, y:number) {
  const R = await physicsReady
  const sim = new R.World({x:0,y:0,z:0})
  sim.timestep=1/60
  const water=theme==='ocean', ground=theme==='land'||theme==='tunnel'
  const body=sim.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,0).lockRotations().enabledTranslations(true,true,false).setLinearDamping(water?3.2:ground?2.4:1.6))
  sim.createCollider(R.ColliderDesc.ball(.5).setMass(1).setRestitution(.12),body)
  for(const side of [-1,1]) sim.createCollider(R.ColliderDesc.cuboid(.5,24,2).setTranslation(side*10,0,0))
  for(const height of [ymin-1,ymax+1])sim.createCollider(R.ColliderDesc.cuboid(12,.5,2).setTranslation(0,height,0))
  let debt=0
  return {
    step(dt:number,tx:number,ty:number){
      debt=Math.min(.12,debt+dt)
      while(debt>=sim.timestep){
        const pos=body.translation(),v=body.linvel()
        const stiffness=water?27:ground?46:39
        body.applyImpulse({x:((tx-pos.x)*stiffness-v.x*5)*sim.timestep,y:((ty-pos.y)*stiffness-v.y*5)*sim.timestep,z:0},true)
        sim.step();debt-=sim.timestep
      }
      return body.translation()
    },
    dispose:()=>sim.free()
  }
}
