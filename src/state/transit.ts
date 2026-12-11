import { setFlightAudio, sfx } from './audio'
import { useStore } from './store'

/**
 * Transit flights: travelling between worlds is a short, forgiving rail-shooter in a futuristic vehicle that
 * fits the terrain (underground · deep sea · land · sky · space). Difficulty rises world by world.
 * Weapons: rapid-fire guns (hold), homing missiles (ammo recharges), and a screen-clearing bomb.
 * There is no game-over: if the hull fails the shields reboot, and the flight can always be skipped.
 */
export type Theme = 'tunnel' | 'ocean' | 'land' | 'sky' | 'space'

interface ThemeDef { label: string; vehicle: string; speed: number; fog: string; enemy: string; enemyName: string; ymin: number; ymax: number; mines: number }
export const THEMES: Record<Theme, ThemeDef> = {
  tunnel: { label: 'Underground maglev line', vehicle: 'Maglev Pod', speed: 46, fog: '#07020f', enemy: '#ff3b5c', enemyName: 'security drones', ymin: -5, ymax: 5, mines: 0 },
  ocean: { label: 'Deep-sea transit', vehicle: 'Hydro-Sub', speed: 34, fog: '#06364a', enemy: '#ff9f43', enemyName: 'rogue sea-mines and drones', ymin: -6, ymax: 5, mines: 0.32 },
  land: { label: 'Canyon run', vehicle: 'Terra Hover-Tank', speed: 50, fog: '#3a1f33', enemy: '#ffb02e', enemyName: 'turret drones and land-mines', ymin: -0.4, ymax: 5.4, mines: 0.28 },
  sky: { label: 'Skyway flight', vehicle: 'Aero Jet', speed: 58, fog: '#8fb8e8', enemy: '#ff4d6d', enemyName: 'raider jets', ymin: -5, ymax: 5, mines: 0 },
  space: { label: 'Interstellar jump', vehicle: 'Star Fighter', speed: 66, fog: '#02030b', enemy: '#ff5d8f', enemyName: 'hostile fighters', ymin: -5, ymax: 5, mines: 0 },
}
/** Which vehicle serves which world (index = world). Difficulty rises with the index. */
export const THEME_OF: Theme[] = ['tunnel', 'ocean', 'land', 'sky', 'space', 'ocean']

export interface Level { name: string; dur: number; spawnMin: number; spawnMax: number; max: number; gunship: number; fireMin: number; fireMax: number; boltSpeed: number; boltDmg: number; boss: boolean }
export const LEVELS: Level[] = [
  { name: 'EASY', dur: 28, spawnMin: 1.9, spawnMax: 3, max: 4, gunship: 0, fireMin: 3.2, fireMax: 4.6, boltSpeed: 32, boltDmg: 6, boss: false },
  { name: 'NORMAL', dur: 32, spawnMin: 1.5, spawnMax: 2.5, max: 5, gunship: 0.12, fireMin: 2.6, fireMax: 3.8, boltSpeed: 36, boltDmg: 7, boss: false },
  { name: 'MEDIUM', dur: 34, spawnMin: 1.3, spawnMax: 2.1, max: 6, gunship: 0.22, fireMin: 2.3, fireMax: 3.4, boltSpeed: 40, boltDmg: 8, boss: false },
  { name: 'HARD', dur: 36, spawnMin: 1.05, spawnMax: 1.8, max: 7, gunship: 0.32, fireMin: 2, fireMax: 3, boltSpeed: 44, boltDmg: 9, boss: false },
  { name: 'EXTREME', dur: 42, spawnMin: 0.95, spawnMax: 1.6, max: 7, gunship: 0.36, fireMin: 1.8, fireMax: 2.7, boltSpeed: 46, boltDmg: 10, boss: true },
]

/** The flight happens far above the game world, so nothing else is in view. */
export const ORIGIN_Y = 4000

export type EKind = 'drone' | 'gunship' | 'mine' | 'boss'
export interface Enemy { id: number; kind: EKind; hp: number; max: number; x: number; y: number; px: number; py: number; z: number; vz: number; ph: number; cd: number }
export interface Missile { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; tgt: number }
export interface Shot { x: number; y: number; z: number; pz: number; life: number }
export interface Bolt { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
export interface Blast { x: number; y: number; z: number; t0: number; size: number }
export interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; c: 0 | 1 | 2 | 3 } // 0 fire · 1 spark · 2 debris · 3 smoke
export interface Pickup { id: number; kind: 'hull' | 'ammo' | 'rapid'; x: number; y: number; z: number; life: number }

export const MAX_AMMO = 5

export const transit = {
  active: false,
  done: false,
  skip: false,
  theme: 'tunnel' as Theme,
  level: 0,
  hue: '#22d3ee',
  phase: 'launch' as 'launch' | 'combat' | 'approach',
  t: 0,
  dur: 30,
  z: 0, // ship position along the flight path (decreases)
  speed: 0,
  sx: 0, // ship offset
  sy: 0,
  inX: 0, // steering target, -1..1
  inY: 0,
  hull: 100,
  inv: 0, // invulnerability timer
  kills: 0,
  combo: 0,
  comboT: 0,
  bestCombo: 0,
  xpGiven: 0,
  firing: false, // guns held down
  gunCd: 0,
  gunSide: 1,
  rapid: 0, // rapid-fire power-up seconds left
  ammo: MAX_AMMO,
  ammoT: 0,
  missileCd: 0,
  bombs: 1,
  flareCd: 0,
  boost: 0,
  spawnCd: 1.2,
  bossSpawned: false,
  boss: null as Enemy | null,
  shake: 0,
  nextId: 1,
  enemies: [] as Enemy[],
  missiles: [] as Missile[],
  shots: [] as Shot[],
  bolts: [] as Bolt[],
  blasts: [] as Blast[],
  parts: [] as Part[],
  pickups: [] as Pickup[],
  onEnd: null as null | (() => void),
}

type Vehicle = Awaited<ReturnType<typeof import('./vehiclePhysics').makeVehicle>>
let vehicle: Vehicle | null = null
let generation = 0
function releaseVehicle() { generation++; vehicle?.dispose(); vehicle = null }

export function boostFlares() {
  const t = transit
  if (!t.active || t.done || t.flareCd > 0) return
  t.boost=1.8; t.flareCd=5; t.inv=Math.max(t.inv,1.15)
  for (const side of [-1,1]) spawnParts(t.sx+side,t.sy,t.z+1,18,8,[0,1,1])
  sfx.flyby()
}

export function resetTransit(theme: Theme, hue: string, level: number, calm = false) {
  const T = transit
  T.active = true; T.done = false; T.skip = false
  T.theme = theme; T.hue = hue
  T.level = Math.max(0, Math.min(LEVELS.length - 1, level))
  T.phase = 'launch'; T.t = 0; T.dur = calm ? 24 : LEVELS[T.level].dur
  T.z = 0; T.speed = 0; T.sx = 0; T.sy = (THEMES[theme].ymin + THEMES[theme].ymax) / 2; T.inX = 0; T.inY = 0
  T.hull = 100; T.inv = 0; T.kills = 0; T.combo = 0; T.comboT = 0; T.bestCombo = 0; T.xpGiven = 0
  T.firing = false; T.gunCd = 0; T.rapid = 0; T.ammo = MAX_AMMO; T.ammoT = 0; T.missileCd = 0; T.bombs = 1
  T.flareCd=0; T.boost=0
  releaseVehicle()
  const token=generation
  void import('./vehiclePhysics').then(m=>m.makeVehicle(theme,THEMES[theme].ymin,THEMES[theme].ymax,T.sx,T.sy)).then(v=>{
    if (token===generation && T.active && !T.done) vehicle=v
    else v.dispose()
  }).catch(()=>{ /* Keep damped steering available when WebAssembly is unavailable. */ })
  T.spawnCd = 1.4; T.bossSpawned = false; T.boss = null; T.shake = 0
  T.enemies.length = 0; T.missiles.length = 0; T.shots.length = 0; T.bolts.length = 0; T.blasts.length = 0; T.parts.length = 0; T.pickups.length = 0
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const laneY = (T: typeof transit) => { const th = THEMES[T.theme]; return rand(th.ymin + 0.6, th.ymax - 0.6) }

function spawnParts(x: number, y: number, z: number, n: number, power: number, kinds: (0 | 1 | 2 | 3)[]) {
  const P = transit.parts
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(rand(-1, 1)), sp = power * rand(0.3, 1)
    const c = kinds[(Math.random() * kinds.length) | 0]
    P.push({ x, y, z, vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.sin(b) * Math.sin(a) * sp, vz: Math.cos(b) * sp, life: rand(0.5, 1.1), max: 1.1, s: c === 2 ? rand(0.12, 0.3) : rand(0.2, 0.5), c })
  }
  if (P.length > 200) P.splice(0, P.length - 200)
}

function blast(x: number, y: number, z: number, size: number) {
  transit.blasts.push({ x, y, z, t0: performance.now(), size })
  if (transit.blasts.length > 8) transit.blasts.shift()
  if (transit.theme === 'land' || transit.theme === 'sky' || transit.theme === 'tunnel') {
    spawnParts(x, y, z, 12, 5, [0, 3, 3])
  }
  spawnParts(x, y, z, Math.round(10 + size * 3), 8 + size * 3, [0, 0, 1, 2])
}

function hurt(n: number) {
  const T = transit
  if (T.inv > 0) return
  T.hull -= n
  T.inv = 0.8
  T.shake = 0.8
  T.combo = 0
  sfx.hit()
  if (T.hull <= 0) {
    T.hull = 45
    T.inv = 3
    useStore.getState().showToast('Shields rebooted — keep flying.', 'info', 'Hull breach')
  }
}

function award(e: Enemy) {
  const T = transit
  const pts = e.kind === 'boss' ? 150 : e.kind === 'gunship' ? 20 : e.kind === 'mine' ? 5 : 10
  if (T.xpGiven < 260) { T.xpGiven += pts; useStore.getState().addXp(pts) }
}

function kill(e: Enemy, fromPlayer: boolean) {
  const T = transit
  const i = T.enemies.indexOf(e)
  if (i >= 0) T.enemies.splice(i, 1)
  const big = e.kind === 'boss' ? 7 : e.kind === 'gunship' ? 4.5 : 3
  blast(e.px, e.py, e.z, big)
  sfx.boom()
  T.shake = Math.max(T.shake, e.kind === 'boss' ? 1.2 : 0.35)
  if (e.kind === 'boss') {
    T.boss = null
    for (let k = 0; k < 6; k++) window.setTimeout(() => { if (transit.active) { blast(e.px + rand(-4, 4), e.py + rand(-2, 2), e.z + rand(-4, 4), 6); sfx.boom() } }, k * 160)
  }
  if (!fromPlayer) return
  T.kills++
  T.combo++
  T.comboT = 2.6
  T.bestCombo = Math.max(T.bestCombo, T.combo)
  award(e)
  if (e.kind !== 'mine' && Math.random() < (e.kind === 'gunship' ? 0.5 : 0.2)) {
    const r = Math.random()
    T.pickups.push({ id: T.nextId++, kind: r < 0.4 ? 'hull' : r < 0.75 ? 'ammo' : 'rapid', x: e.px, y: e.py, z: e.z, life: 9 })
  }
}

function damage(e: Enemy, n: number) {
  e.hp -= n
  if (e.hp <= 0) kill(e, true)
  else { spawnParts(e.px, e.py, e.z, 6, 6, [1, 1, 0]); sfx.hit() }
}

/** The enemy a missile fired right now would lock onto (closest to the aim line), if any. */
export function bestTarget(): Enemy | null {
  const T = transit
  let best: Enemy | null = null
  let bd = 1e9
  for (const e of T.enemies) {
    const a = T.z - e.z
    if (a < 6 || a > 140) continue
    const d = Math.hypot(e.px - T.sx, e.py - T.sy) + a * 0.03 - (e.kind === 'boss' ? 6 : 0)
    if (d < bd && Math.abs(e.px - T.sx) < 20 && Math.abs(e.py - T.sy) < 14) { bd = d; best = e }
  }
  return best
}

/** Homing missile (uses ammo, which recharges). */
export function fireMissile() {
  const T = transit
  if (!T.active || T.done || T.phase === 'launch' || T.missileCd > 0 || T.ammo < 1) return
  T.ammo -= 1
  T.missileCd = 0.3
  const best = bestTarget()
  const side = T.missiles.length % 2 ? 1 : -1
  T.missiles.push({ id: T.nextId++, x: T.sx + side * 0.9, y: T.sy - 0.1, z: T.z - 1.5, vx: side * 3, vy: 0, vz: -115, life: 2.6, tgt: best ? best.id : 0 })
  if (T.missiles.length > 12) T.missiles.shift()
  sfx.missile()
}

/** Screen-clearing bomb. */
export function fireBomb() {
  const T = transit
  if (!T.active || T.done || T.phase === 'launch' || T.bombs < 1) return
  T.bombs -= 1
  T.shake = 1.2
  sfx.boom()
  blast(T.sx, T.sy, T.z - 14, 12)
  for (const e of [...T.enemies]) {
    if (T.z - e.z > 150) continue
    if (e.kind === 'boss') damage(e, 8)
    else kill(e, true)
  }
  T.bolts.length = 0
}

function fireGuns() {
  const T = transit
  T.gunCd = T.rapid > 0 ? 0.06 : 0.12
  T.gunSide = -T.gunSide
  T.shots.push({ x: T.sx + T.gunSide * 0.85, y: T.sy - 0.1, z: T.z - 1.2, pz: T.z - 1.2, life: 0.9 })
  if (T.shots.length > 48) T.shots.shift()
  spawnParts(T.sx + T.gunSide * 0.85, T.sy - 0.1, T.z - 1.6, 1, 4, [1])
  sfx.gun()
}

function spawnEnemy(T: typeof transit, lv: Level) {
  const th = THEMES[T.theme]
  const r = Math.random()
  const kind: EKind = th.mines > 0 && r < th.mines ? 'mine' : r < th.mines + lv.gunship ? 'gunship' : 'drone'
  const hp = kind === 'gunship' ? 3 : 1
  T.enemies.push({
    id: T.nextId++, kind, hp, max: hp, x: rand(-9, 9), y: laneY(T), px: 0, py: 0, z: T.z - 125,
    vz: kind === 'mine' ? 0 : kind === 'gunship' ? 9 : 14, ph: rand(0, 6), cd: rand(0.24, 0.58),
  })
}

function enemyShoot(e: Enemy, T: typeof transit, lv: Level, spread = 0) {
  const dx = T.sx - e.px + spread, dy = T.sy - e.py, dz = T.z - e.z
  const l = Math.hypot(dx, dy, dz) || 1
  T.bolts.push({ x: e.px, y: e.py, z: e.z, vx: (dx / l) * lv.boltSpeed, vy: (dy / l) * lv.boltSpeed, vz: (dz / l) * lv.boltSpeed, life: 3.4 })
  if (T.bolts.length > 30) T.bolts.shift()
}

/** Advance the flight by dt seconds. The 3D scene reads `transit`. */
export function stepTransit(dt: number) {
  const T = transit
  if (!T.active || T.done) return
  const lv = LEVELS[T.level]
  const th = THEMES[T.theme]
  T.t += dt
  T.phase = T.t < 3 ? 'launch' : T.t < T.dur - 5 ? 'combat' : 'approach'
  T.gunCd = Math.max(0, T.gunCd - dt)
  T.missileCd = Math.max(0, T.missileCd - dt)
  T.inv = Math.max(0, T.inv - dt)
  T.shake = Math.max(0, T.shake - dt * 1.6)
  T.rapid = Math.max(0, T.rapid - dt)
  T.comboT = Math.max(0, T.comboT - dt)
  if (T.comboT === 0) T.combo = 0
  if (T.ammo < MAX_AMMO) { T.ammoT += dt; if (T.ammoT >= 2.2) { T.ammoT = 0; T.ammo++ } } else T.ammoT = 0

  // speed: eases out of the launch, surges on the final approach
  const ramp = Math.min(1, T.t / 2.6)
  const surge = T.phase === 'approach' ? 1 + (1 - (T.dur - T.t) / 5) * 0.7 : 1
  T.flareCd=Math.max(0,T.flareCd-dt); T.boost=Math.max(0,T.boost-dt)
  T.speed = (1+T.boost*.34)*th.speed * (0.2 + 0.8 * ramp * ramp) * surge
  T.z -= T.speed * dt

  // steering (smoothed) inside the vehicle's lane
  const k = Math.min(1, dt * 5)
  const ty = th.ymin + ((T.inY + 1) / 2) * (th.ymax - th.ymin)
  if (vehicle) {
    const pos = vehicle.step(dt,T.inX*9,ty)
    T.sx=pos.x; T.sy=pos.y
  } else {
    T.sx += (T.inX * 9 - T.sx) * k
    T.sy += (ty - T.sy) * k
  }

  if (T.firing && T.gunCd <= 0 && T.phase !== 'launch') fireGuns()

  // enemies spawn during the combat phase
  if (T.phase === 'combat') {
    T.spawnCd -= dt
    if (T.spawnCd <= 0 && T.enemies.length < lv.max) { T.spawnCd = rand(lv.spawnMin, lv.spawnMax); spawnEnemy(T, lv) }
    if (lv.boss && !T.bossSpawned && T.t > T.dur - 17) {
      T.bossSpawned = true
      const hp = 26
      const b: Enemy = { id: T.nextId++, kind: 'boss', hp, max: hp, x: 0, y: (th.ymin + th.ymax) / 2, px: 0, py: 0, z: T.z - 70, vz: 0, ph: 0, cd: 1.4 }
      T.enemies.push(b)
      T.boss = b
      useStore.getState().showToast('A heavy cruiser is blocking the route — take it down!', 'info', 'Boss incoming')
    }
  }

  for (let i = T.enemies.length - 1; i >= 0; i--) {
    const e = T.enemies[i]
    if (e.kind === 'boss') {
      e.z = T.z - 62
      e.px = Math.sin(T.t * 0.9) * 7
      e.py = (th.ymin + th.ymax) / 2 + Math.cos(T.t * 0.7) * 2.2
      if (T.t > T.dur - 4.5) { T.enemies.splice(i, 1); T.boss = null; continue } // retreats before the gate
      e.cd -= dt
      if (e.cd <= 0) {
        e.cd = 1.5
        enemyShoot(e, T, lv)
        enemyShoot(e, T, lv, 4)
        enemyShoot(e, T, lv, -4)
      }
      continue
    }
    e.z += e.vz * dt
    e.px = e.x + (e.kind === 'mine' ? 0 : Math.sin(T.t * 1.3 + e.ph) * 2.4)
    e.py = e.y + (e.kind === 'mine' ? Math.sin(T.t * 2 + e.ph) * 0.3 : Math.cos(T.t * 1.1 + e.ph) * 1.2)
    const a = T.z - e.z // distance ahead of the ship
    if (a < -14) { T.enemies.splice(i, 1); continue }
    if (e.kind !== 'mine' && T.phase === 'combat' && a < 75 && a > 14) {
      e.cd -= dt
      if (e.cd <= 0) {
        e.cd = rand(lv.fireMin, lv.fireMax)
        enemyShoot(e, T, lv)
        if (e.kind === 'gunship') { enemyShoot(e, T, lv, 2.5); enemyShoot(e, T, lv, -2.5) }
      }
    }
    if (Math.abs(a) < 2.4 && Math.abs(e.px - T.sx) < 1.9 && Math.abs(e.py - T.sy) < 1.7) {
      kill(e, false)
      hurt(e.kind === 'mine' ? 16 : 14)
    }
  }

  for (let i = T.bolts.length - 1; i >= 0; i--) {
    const b = T.bolts[i]
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt
    if (b.life <= 0 || b.z > T.z + 25) { T.bolts.splice(i, 1); continue }
    if (Math.hypot(b.x - T.sx, b.y - T.sy, b.z - T.z) < 1.5) { T.bolts.splice(i, 1); blast(b.x, b.y, b.z, 1.2); hurt(lv.boltDmg) }
  }

  // player gun shots (fast, straight)
  for (let i = T.shots.length - 1; i >= 0; i--) {
    const s = T.shots[i]
    s.pz = s.z
    s.z -= 240 * dt
    s.life -= dt
    let used = false
    for (const e of T.enemies) {
      const r = e.kind === 'boss' ? 3.4 : e.kind === 'gunship' ? 2.2 : 1.8
      if (Math.abs(e.px - s.x) < r && Math.abs(e.py - s.y) < r && s.z - 1.8 < e.z && s.pz + 1.8 > e.z) { damage(e, 1); used = true; break }
    }
    if (used || s.life <= 0) T.shots.splice(i, 1)
  }

  for (let i = T.missiles.length - 1; i >= 0; i--) {
    const m = T.missiles[i]
    const tgt = m.tgt ? T.enemies.find((e) => e.id === m.tgt) : undefined
    if (tgt) {
      const dx = tgt.px - m.x, dy = tgt.py - m.y, dz = tgt.z - m.z
      const l = Math.hypot(dx, dy, dz) || 1
      const kk = Math.min(1, dt * 5)
      m.vx += ((dx / l) * 115 - m.vx) * kk
      m.vy += ((dy / l) * 115 - m.vy) * kk
      m.vz += ((dz / l) * 115 - m.vz) * kk
    }
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.life -= dt
    spawnParts(m.x, m.y, m.z + 1, 1, 2, [3, 0])
    let hit = false
    for (const e of T.enemies) {
      const r = e.kind === 'boss' ? 4 : 2.6
      if (Math.hypot(e.px - m.x, e.py - m.y, e.z - m.z) < r) { damage(e, 3); blast(m.x, m.y, m.z, 2.5); hit = true; break }
    }
    if (hit || m.life <= 0) T.missiles.splice(i, 1)
  }

  // pickups drift toward the ship
  for (let i = T.pickups.length - 1; i >= 0; i--) {
    const p = T.pickups[i]
    p.z += 14 * dt
    p.life -= dt
    if (p.life <= 0 || p.z > T.z + 20) { T.pickups.splice(i, 1); continue }
    if (Math.abs(p.x - T.sx) < 2.3 && Math.abs(p.y - T.sy) < 2.3 && Math.abs(p.z - T.z) < 2.6) {
      if (p.kind === 'hull') T.hull = Math.min(100, T.hull + 25)
      else if (p.kind === 'ammo') T.ammo = MAX_AMMO
      else T.rapid = 8
      spawnParts(p.x, p.y, p.z, 14, 6, [1, 1, 0])
      sfx.pickup()
      T.pickups.splice(i, 1)
    }
  }

  // particles
  for (let i = T.parts.length - 1; i >= 0; i--) {
    const p = T.parts[i]
    if (p.c === 3) { p.vy += 7 * dt; p.s += dt * 0.55 }
    if (p.c === 2 && T.theme !== 'space') p.vy -= 8 * dt
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
    p.vx *= 0.985; p.vy *= 0.985; p.vz *= 0.985
    p.life -= dt
    if (p.life <= 0) T.parts.splice(i, 1)
  }

  const now = performance.now()
  while (T.blasts.length && now - T.blasts[0].t0 > 750) T.blasts.shift()

  if (T.t >= T.dur || T.skip) { T.done = true; releaseVehicle(); T.onEnd?.() }
}

/** Safely cancel a flight (e.g. when leaving the game mid-flight). */
export function abortTransit() {
  releaseVehicle()
  const T = transit
  T.active = false
  T.done = true
  T.onEnd = null
  setFlightAudio(null)
  if (useStore.getState().transitOn) useStore.setState({ transitOn: false, warping: false, travelCap: null })
}
