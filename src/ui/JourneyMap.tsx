import { useState } from 'react'
import { useStore } from '../state/store'
import { travelWorld, warpTo } from '../state/actions'
import { THEMES, type Theme } from '../state/transit'
import { worlds, orbsIn, isUnlocked, unlockHint } from '../world/universe'
import { zones } from '../world/layout'

export default function JourneyMap(){
  const [vehicle,setVehicle]=useState<Theme>('sky')
  const [destination,setDestination]=useState(worlds.findIndex(w=>w.id==='tidal'))
  const s=useStore()
  const world=worlds[destination]
  const open=isUnlocked(destination,s.orbs,s.collected.length)
  return <section className="journey-chart">
    <div className="chart-orbit" aria-label="World destinations">
      <strong>NEXUS</strong>
      {worlds.map((w,i)=>{
        const a=i*Math.PI/3-Math.PI/2
        return <button key={w.id} aria-pressed={destination===i} onClick={()=>setDestination(i)} style={{left:(50+34*Math.cos(a))+'%',top:(50+35*Math.sin(a))+'%',color:w.color}}>{w.name}</button>
      })}
    </div>
    <h3>{world.name}</h3><p>{world.sub} · {orbsIn(s.orbs,destination)}/6 orbs</p>
    <label>Board a vehicle <select value={vehicle} onChange={e=>setVehicle(e.target.value as Theme)}>
      {Object.entries(THEMES).map(([key,t])=><option key={key} value={key}>{t.vehicle}</option>)}
    </select></label>
    <button className="btn btn-primary" disabled={!open || s.world===destination} onClick={()=>travelWorld(destination,vehicle)}>{s.world===destination?'Current world':'Depart for '+world.name}</button>
    {!open && <p>{unlockHint(destination)}</p>}
    <h3>Nexus districts</h3><div className="districts">{zones.map((z,i)=><button key={z.id} className="chip" onClick={()=>warpTo(i)}>{z.name}</button>)}</div>
  </section>
}
