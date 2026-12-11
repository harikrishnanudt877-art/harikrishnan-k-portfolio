import { SKY_TOTAL, titleFor, xpInfo } from './xp'
import { create } from 'zustand'
import { tokens } from '../world/layout'
import { achievements, missionDone, missions, type Ctx } from '../data/missions'
import { stats } from './engine'
import { sfx } from './audio'
import { isUnlocked, orbs as orbList, unlockHint, worlds } from '../world/universe'

export type Mode = 'boot' | 'play' | 'recruiter'
export type Quality = 'high' | 'low' | 'off'
export type RecruiterView = 'cinematic' | 'classic'
const initialQuality = (): Quality => {
  try {
    const m = location.search.match(/fx=(high|low|off)/)
    if (m) return m[1] as Quality
    const v = localStorage.getItem('hk-quality')
    if (v === 'high' || v === 'low' || v === 'off') return v
  } catch { /* ignore */ }
  if (window.matchMedia('(pointer: coarse)').matches) return 'off'
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if ((memory && memory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return 'low'
  return 'high'
}
export interface Toast { id: number; text: string; title?: string; kind: 'info' | 'token' | 'ach' }

const KEY = 'hk-universe-v2'
interface Saved { xp: number; sky: string[]; collected: string[]; visited: string[]; solved: string[]; achievements: string[]; zonesSeen: number[]; completed: number[]; intro: boolean; orbs: string[] }
const blank: Saved = { xp: 0, sky: [], orbs: [], collected: [], visited: [], solved: [], achievements: [], zonesSeen: [], completed: [], intro: false }
const load = (): Saved => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!v) return blank
    return {
      ...blank,
      ...v,
      collected: (v.collected || []).filter((x: string) => tokens.some((t) => t.id === x)),
      orbs: (v.orbs || []).filter((x: string) => orbList.some((o) => o.id === x)),
      xp: Number.isFinite(v.xp) ? Math.max(0, v.xp) : 0,
      sky: Array.isArray(v.sky) ? v.sky.filter((x: unknown) => typeof x === 'string').slice(0, SKY_TOTAL) : [],
    }
  } catch { return blank }
}
const saved = load()

interface Store extends Saved {
  world: number | null
  collectOrb: (id: string) => void
  collectSky: (id: string) => void
  addXp: (n: number) => void
  mode: Mode
  driving: boolean
  ready: boolean
  zone: number
  panelId: string | null
  nearId: string | null
  hoverId: string | null
  toast: Toast | null
  warping: boolean
  transitOn: boolean // a world-to-world flight (rail shooter) is playing
  travelCap: { kind: string; label: string; to: string; hue: string; n: number } | null // on-screen caption while a travel cinematic plays
  banner: { zone: number; n: number } | null
  tour: number | null
  helpOpen: boolean
  logOpen: boolean
  cinematic: boolean // story intro / ending: player frozen
  ending: boolean
  missionCard: { zone: number; n: number } | null
  trackerOpen: boolean
  quality: Quality
  profileReturn: Mode
  recruiterView: RecruiterView // 'cinematic' = 3D scroll experience (default), 'classic' = original DOM profile
  inHub: boolean
  touch: boolean
  reduced: boolean
  setMode: (m: Mode) => void
  collect: (id: string) => void
  markVisited: (id: string) => void
  markSolved: (id: string) => void
  enterZone: (z: number) => void
  evaluate: () => void
  resetProgress: () => void
  cycleQuality: () => void
  degradeQuality: () => void
  showToast: (text: string, kind?: Toast['kind'], title?: string) => void
}

let toastN = 0
let bannerN = 0
export const nextBanner = () => ++bannerN

const queue: Toast[] = []
let showing = false
function pump(set: (p: Partial<Store>) => void) {
  if (showing) return
  const t = queue.shift()
  if (!t) { set({ toast: null }); return }
  showing = true
  set({ toast: t })
  window.setTimeout(() => { showing = false; pump(set) }, t.kind === 'info' ? 3200 : 3800)
}

const persist = (s: Store) => {
  try {
    const d: Saved = { xp: s.xp, sky: s.sky, collected: s.collected, visited: s.visited, solved: s.solved, achievements: s.achievements, zonesSeen: s.zonesSeen, completed: s.completed, intro: s.intro, orbs: s.orbs }
    localStorage.setItem(KEY, JSON.stringify(d))
  } catch { /* storage unavailable */ }
}

export const useStore = create<Store>((set, get) => ({
  ...saved,
  world: null,
  mode: 'boot',
  driving: false,
  ready: false,
  zone: 0,
  panelId: null,
  nearId: null,
  hoverId: null,
  toast: null,
  warping: false,
  transitOn: false,
  travelCap: null,
  banner: null,
  tour: null,
  helpOpen: false,
  logOpen: false,
  cinematic: false,
  ending: false,
  missionCard: null,
  trackerOpen: typeof window === 'undefined' || !window.matchMedia('(pointer: coarse), (max-width: 820px)').matches,
  quality: initialQuality(),
  profileReturn: 'boot',
  recruiterView: 'cinematic',
  inHub: false,
  touch: typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
  reduced: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  setMode: (mode) => set({ ...(mode === 'recruiter' ? { profileReturn: get().mode, recruiterView: 'cinematic' as const } : {}), mode, panelId: null, tour: null, helpOpen: false, logOpen: false, cinematic: false, ending: false }),

  showToast: (text, kind = 'info', title) => {
    queue.push({ id: ++toastN, text, kind, title })
    pump(set as (p: Partial<Store>) => void)
  },

  collect: (id) => {
    const s = get()
    if (s.collected.includes(id)) return
    const t = tokens.find((x) => x.id === id)
    if (!t) return
    const collected = [...s.collected, id]
    set({ collected })
    sfx.pickup()
    get().addXp(20)
    const done = collected.length === tokens.length
    s.showToast(t.fact, 'token', done ? `All ${tokens.length} data shared` : `Data shared ${collected.length}/${tokens.length}`)
    get().evaluate()
  },

  collectOrb: (id) => {
    const s = get()
    const o = orbList.find((x) => x.id === id)
    if (!o || s.orbs.includes(id)) return
    const orbs = [...s.orbs, id]
    const wasOpen = worlds.map((_, i) => isUnlocked(i, s.orbs, s.collected.length))
    set({ orbs })
    const n = orbs.filter((x) => x.startsWith(worlds[o.world].id + '-')).length
    if (o.secret) sfx.secret(); else sfx.orb(n)
    s.showToast(o.fact.replace('SECRET · ', ''), 'token', o.secret ? 'Secret discovered!' : `${worlds[o.world].name} · orb ${n}/6`)
    worlds.forEach((w, i) => { if (!wasOpen[i] && isUnlocked(i, orbs, s.collected.length)) { window.setTimeout(() => { sfx.unlock(); get().showToast(`${w.name} portal is now open in the Nexus.`, 'ach', 'New world unlocked') }, 900) } })
    persist(get())
  },

  addXp: (n) => {
    const before = xpInfo(get().xp).level
    const xp = get().xp + n
    set({ xp })
    const after = xpInfo(xp).level
    if (after > before) {
      window.setTimeout(() => { sfx.unlock(); get().showToast(`You reached level ${after} — ${titleFor(after)}.`, 'ach', 'Level up!') }, 1400)
    }
    persist(get())
  },

  collectSky: (id) => {
    const s = get()
    if (s.sky.includes(id)) return
    const sky = [...s.sky, id]
    set({ sky })
    sfx.orb(Math.min(6, sky.length))
    s.showToast('Great air control. More bonus orbs float above the jump pads.', 'token', `Sky orb ${sky.length}/${SKY_TOTAL} · +15 XP`)
    get().addXp(15)
  },

  markVisited: (id) => {
    const s = get()
    if (s.visited.includes(id)) return
    set({ visited: [...s.visited, id] })
    get().addXp(5)
    get().evaluate()
  },

  markSolved: (id) => {
    const s = get()
    if (s.solved.includes(id)) return
    set({ solved: [...s.solved, id] })
    sfx.win()
    get().addXp(40)
    get().evaluate()
  },

  enterZone: (z) => {
    const s = get()
    set({ zone: z, banner: { zone: z, n: nextBanner() }, zonesSeen: s.zonesSeen.includes(z) ? s.zonesSeen : [...s.zonesSeen, z] })
    get().evaluate()
  },

  evaluate: () => {
    const s = get()
    // missions
    const completed = [...s.completed]
    const newly: number[] = []
    missions.forEach((m, i) => {
      if (!completed.includes(i) && missionDone(m, s.visited, s.solved)) { completed.push(i); newly.push(i) }
    })
    // achievements
    const ctx: Ctx = {
      collected: s.collected.length, totalTokens: tokens.length, visited: s.visited, solved: s.solved, zonesSeen: s.zonesSeen,
      completed, distance: stats.distance, runMeters: stats.runMeters, jumps: stats.jumps,
    }
    const won = achievements.filter((a) => !s.achievements.includes(a.id) && a.test(ctx))
    if (newly.length || won.length) {
      set({ completed, achievements: [...s.achievements, ...won.map((a) => a.id)] })
      newly.forEach((i) => {
        sfx.win()
        set({ missionCard: { zone: i, n: nextBanner() } })
      })
      won.forEach((a) => get().showToast(a.desc, 'ach', `Achievement · ${a.title}`))
      if (completed.length === missions.length && newly.length) window.setTimeout(() => set({ ending: true, cinematic: true, panelId: null }), 4200)
    }
    persist(get())
  },

  cycleQuality: () => {
    const next: Quality = get().quality === 'high' ? 'low' : get().quality === 'low' ? 'off' : 'high'
    try { localStorage.setItem('hk-quality', next) } catch { /* ignore */ }
    set({ quality: next })
    get().showToast(`Visual effects: ${next === 'high' ? 'High (reflections, bloom, grain)' : next === 'low' ? 'Balanced (bloom)' : 'Off (fastest)'}`)
  },
  degradeQuality: () => {
    const q = get().quality
    if (q === 'off') return
    const next: Quality = q === 'high' ? 'low' : 'off'
    set({ quality: next })
    get().showToast(`Frame rate was low — visual effects reduced to ${next === 'low' ? 'Balanced' : 'Off'}. Tap FX to change.`)
  },
  resetProgress: () => {
    try { localStorage.removeItem(KEY) } catch { /* ignore */ }
    stats.distance = 0; stats.jumps = 0; stats.runMeters = 0
    set({ ...blank, world: null, ending: false, cinematic: false })
  },
}))
