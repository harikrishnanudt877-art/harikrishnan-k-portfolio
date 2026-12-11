import { useEffect, useRef } from 'react'
import { cam, input } from '../state/engine'
import { toggleMute } from '../state/audio'
import { useStore } from '../state/store'
import { closePanel, inspectNearest, warpTo } from '../state/actions'

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

export function useKeyboard() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (s.mode !== 'play' || s.cinematic) return
      const tag = (e.target as HTMLElement)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA'
      if (e.code === 'Escape') {
        if (s.panelId) closePanel()
        else if (s.logOpen) useStore.setState({ logOpen: false })
        else if (s.helpOpen) useStore.setState({ helpOpen: false })
        return
      }
      if (typing) return
      if (s.panelId || s.logOpen || s.transitOn || s.warping || (s.helpOpen && e.code !== 'KeyH')) return // let the dialog handle its own keys
      if (e.code === 'Space') { if (tag === 'BUTTON') return; e.preventDefault(); if (!e.repeat) input.jump = true; input.jumpHeld = true; return }
      if (e.code === 'KeyQ' || e.code === 'KeyF') { if (!e.repeat) input.dash = true; return }
      if (e.code === 'KeyM') { toggleMute(); return }
      if (e.code === 'KeyJ') { useStore.setState({ logOpen: true }); return }
      if (MOVE_KEYS.has(e.code)) {
        input.keys.add(e.code)
        if (e.code.startsWith('Arrow')) e.preventDefault()
        return
      }
      if (e.code === 'KeyE' || e.code === 'Enter') {
        if (tag === 'BUTTON' && e.code === 'Enter') return
        inspectNearest()
      } else if (e.code === 'KeyH') useStore.setState({ helpOpen: !s.helpOpen })
      else if (/^Digit[1-6]$/.test(e.code)) warpTo(Number(e.code.slice(5)) - 1)
    }
    const up = (e: KeyboardEvent) => { input.keys.delete(e.code); if (e.code === 'Space') input.jumpHeld = false }
    const blur = () => { input.keys.clear(); input.jumpHeld = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])
}

/** Drag to orbit the camera (mouse or touch). Attach to the canvas wrapper. */
export function useOrbit(el: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = el.current
    if (!node) return
    let id: number | null = null
    let lx = 0
    let ly = 0
    const down = (e: PointerEvent) => {
      if (useStore.getState().mode !== 'play' || !(e.target instanceof HTMLCanvasElement)) return
      id = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      cam.yaw -= (e.clientX - lx) * 0.005
      cam.pitch = Math.max(0.12, Math.min(1.15, cam.pitch + (e.clientY - ly) * 0.004))
      lx = e.clientX
      ly = e.clientY
    }
    const end = (e: PointerEvent) => { if (e.pointerId === id) id = null }
    const wheel = (e: WheelEvent) => {
      if (useStore.getState().mode !== 'play' || !(e.target instanceof HTMLCanvasElement)) return
      cam.base = Math.max(6, Math.min(20, cam.base + e.deltaY * 0.01))
    }
    node.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    node.addEventListener('wheel', wheel, { passive: true })
    return () => {
      node.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      node.removeEventListener('wheel', wheel)
    }
  }, [el])
}

export function Joystick() {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const pid = useRef<number | null>(null)
  const set = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect()
    const max = r.width / 2
    let dx = e.clientX - (r.left + max)
    let dy = e.clientY - (r.top + max)
    const l = Math.hypot(dx, dy)
    if (l > max) { dx = (dx / l) * max; dy = (dy / l) * max }
    input.joyX = dx / max
    input.joyY = dy / max
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const end = () => {
    pid.current = null
    input.joyX = 0
    input.joyY = 0
    if (knob.current) knob.current.style.transform = 'translate(0,0)'
  }
  return (
    <div
      ref={base}
      data-nodrag
      className="joy"
      role="presentation"
      onPointerDown={(e) => { pid.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); set(e) }}
      onPointerMove={(e) => { if (pid.current === e.pointerId) set(e) }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} className="joy-knob" />
    </div>
  )
}

