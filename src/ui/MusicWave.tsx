import { useEffect, useRef } from 'react'
import { getAnalyser, isMuted } from '../state/audio'

/** Live music-wave bars driven by the game's audio analyser (gently idles when muted / before audio starts). */
export default function MusicWave({ bars = 22, width = 112, height = 26, color = '#22d3ee', className = '' }: { bars?: number; width?: number; height?: number; color?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    cv.width = width * dpr
    cv.height = height * dpr
    const g = cv.getContext('2d')
    if (!g) return
    g.scale(dpr, dpr)
    const data = new Uint8Array(128)
    let raf = 0
    let last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || now - last < 33) return
      last = now
      const an = getAnalyser()
      const live = !!an && !isMuted()
      if (live && an) an.getByteFrequencyData(data); else data.fill(0)
      g.clearRect(0, 0, width, height)
      const bw = width / bars
      for (let i = 0; i < bars; i++) {
        const v = data[Math.floor(Math.pow(i / bars, 1.5) * 96)] / 255
        const idle = (live ? 0.1 : 0.06) + 0.06 * Math.sin(now / 380 + i * 0.7)
        const h = Math.max(2, Math.max(v, idle) * height)
        g.globalAlpha = 0.45 + Math.min(0.55, v)
        g.fillStyle = color
        const x = i * bw + 1
        const y = (height - h) / 2
        if (g.roundRect) { g.beginPath(); g.roundRect(x, y, Math.max(1, bw - 2), h, 2); g.fill() } else g.fillRect(x, y, Math.max(1, bw - 2), h)
      }
      g.globalAlpha = 1
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [bars, width, height, color])
  return <canvas ref={ref} className={`musicwave ${className}`} style={{ width, height }} aria-hidden="true" />
}
