import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { useStore } from '../state/store'
import { LEVELS, MAX_AMMO, THEMES, boostFlares, fireBomb, fireMissile, transit } from '../state/transit'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** On-screen controls + readout for the world-to-world flight. */
export default function TransitHUD() {
  const on = useStore((s) => s.transitOn)
  const touch = useStore((s) => s.touch)
  const [, tick] = useState(0)
  const keys = useRef(new Set<string>())

  useEffect(() => {
    if (!on) return
    const id = window.setInterval(() => tick((n) => n + 1), 100)
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); transit.firing = true; return }
      if (e.code === 'KeyM' || e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (!e.repeat) fireMissile(); return }
      if (e.code === 'KeyF') { if (!e.repeat) boostFlares(); return }
      if (e.code === 'KeyB') { if (!e.repeat) fireBomb(); return }
      if (e.code === 'Escape') { transit.skip = true; return }
      keys.current.add(e.code)
    }
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') transit.firing = false; keys.current.delete(e.code) }
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const k = keys.current
      let ax = 0, ay = 0
      if (k.has('KeyA') || k.has('ArrowLeft')) ax -= 1
      if (k.has('KeyD') || k.has('ArrowRight')) ax += 1
      if (k.has('KeyW') || k.has('ArrowUp')) ay += 1
      if (k.has('KeyS') || k.has('ArrowDown')) ay -= 1
      if (ax || ay) { transit.inX = clamp(transit.inX + ax * dt * 2.2, -1, 1); transit.inY = clamp(transit.inY + ay * dt * 2.2, -1, 1) }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.clearInterval(id)
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      keys.current.clear()
      transit.firing = false
    }
  }, [on])

  if (!on) return null
  const cfg = THEMES[transit.theme]
  const lv = LEVELS[transit.level]
  const aim = (e: RPointerEvent) => {
    transit.inX = clamp(((e.clientX / window.innerWidth) * 2 - 1) * 1.15, -1, 1)
    transit.inY = clamp((1 - (e.clientY / window.innerHeight) * 2) * 1.15, -1, 1)
  }
  const phaseText = transit.phase === 'launch' ? `Launching · ${cfg.vehicle}` : transit.phase === 'combat' ? `Destroy the ${cfg.enemyName}` : 'Approaching the gate…'
  const hull = Math.max(0, Math.round(transit.hull))
  const boss = transit.boss
  const hold = (e: RPointerEvent<HTMLButtonElement>, v: boolean) => { e.stopPropagation(); transit.firing = v }

  return (
    <div
      className="transit"
      style={{ ['--hue' as string]: transit.hue }}
      onContextMenu={(e) => { e.preventDefault(); fireMissile() }}
      onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e) }}
      onPointerDown={(e) => { aim(e); if (e.pointerType === 'mouse' && e.button === 0) transit.firing = true }}
      onPointerUp={(e) => { if (e.pointerType === 'mouse') transit.firing = false }}
      onPointerLeave={() => { transit.firing = false }}
    >
      <div className="transit-top" data-nodrag>
        <div>
          <span className="kicker">{cfg.label} · <b className="lv">{lv.name}</b></span>
          <strong>{phaseText}</strong>
        </div>
        <button className="chip" onPointerDown={(e) => { e.stopPropagation(); transit.skip = true }}>Skip flight ›</button>
      </div>

      {boss && (
        <div className="transit-boss" data-nodrag>
          <span>HEAVY CRUISER</span>
          <div className="transit-hull"><i style={{ width: `${(boss.hp / boss.max) * 100}%`, background: '#ff3b5c' }} /></div>
        </div>
      )}

      {transit.combo >= 2 && <div className="transit-combo" key={transit.combo}>COMBO ×{transit.combo}</div>}
      {transit.rapid > 0 && <div className="transit-rapid">RAPID FIRE {Math.ceil(transit.rapid)}s</div>}

      <div className="transit-stats" data-nodrag>
        <div className="transit-hull" aria-label={`Hull ${hull} percent`}><i style={{ width: `${hull}%` }} /></div>
        <span>HULL {hull}%</span>
        <span className="pips" aria-label={`${transit.ammo} missiles`}>MISSILES {Array.from({ length: MAX_AMMO }, (_, i) => (i < transit.ammo ? '●' : '○')).join(' ')}</span>
        <span>BOMBS {transit.bombs} · ◆ {transit.kills} destroyed</span>
      </div>

      <p className="transit-help" data-nodrag>
        {touch ? 'Drag to steer · hold GUNS · tap MISSILE / BOMB' : 'Move: mouse / WASD · Guns: hold click or Space · Missile: right-click or M · Bomb: B · Esc: skip'}
      </p>

      <div className="transit-btns" data-nodrag>
        <button className="transit-btn small" disabled={transit.flareCd>0} onPointerDown={e=>{e.stopPropagation();boostFlares()}}>{transit.flareCd>0?Math.ceil(transit.flareCd):'FLARE · F'}</button>
        <button className="transit-btn small" onPointerDown={(e) => { e.stopPropagation(); fireBomb() }} aria-label="Bomb">BOMB</button>
        <button className="transit-btn small" onPointerDown={(e) => { e.stopPropagation(); fireMissile() }} aria-label="Missile">MISSILE</button>
        <button className="transit-btn big" onPointerDown={(e) => hold(e, true)} onPointerUp={(e) => hold(e, false)} onPointerCancel={(e) => hold(e, false)} onPointerLeave={(e) => hold(e, false)} aria-label="Guns (hold)">GUNS</button>
      </div>
    </div>
  )
}
