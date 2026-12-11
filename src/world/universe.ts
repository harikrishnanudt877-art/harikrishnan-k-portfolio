// Multi-world data: five far-apart islands reached through portals in the Nexus.
export interface WorldDef { id: string; name: string; sub: string; color: string; accent: string; fog: string; ground: string; cx: number; cz: number }
export const WR = 44 // island radius
const RING = 620
const base = [
  { id: 'cyber', name: 'Cyberpunk Metropolis', sub: 'Neon · Skyline · Traffic', color: '#ff2bd6', accent: '#22d3ee', fog: '#14041f', ground: '#1a0b2e' },
  { id: 'nature', name: 'Nature Realm', sub: 'Peaks · Forest · Falls', color: '#4ade80', accent: '#fde68a', fog: '#06241a', ground: '#12331f' },
  { id: 'innov', name: 'Innovation Universe', sub: 'Labs · Code · Holograms', color: '#38bdf8', accent: '#f8fafc', fog: '#051a2e', ground: '#0e2a44' },
  { id: 'creative', name: 'Creative Dimension', sub: 'Impossible · Hidden · Strange', color: '#fbbf24', accent: '#c084fc', fog: '#22093a', ground: '#2a1048' },
  { id: 'space', name: 'Space Frontier', sub: 'Stations · Planets · Missions', color: '#a78bfa', accent: '#fb7185', fog: '#02030b', ground: '#101426' },  { id: 'tidal', name: 'Tidal Observatory', sub: 'Turbines · Tides · Survey buoys', color: '#64f6de', accent: '#ffb86b', fog: '#123243', ground: '#223d4c' },
]
export const worlds: WorldDef[] = base.map((w, i) => {
  const a = (i * Math.PI * 2) / base.length + 0.3
  return { ...w, cx: Math.round(RING * Math.cos(a)), cz: Math.round(RING * Math.sin(a)) }
})

const facts: string[][] = [
  ['Flagship: AI-Based Smart Waste Management System (Mar 2026).', 'Driver Drowsiness Detection System (Dec 2025).', 'Campus Faculty Resource Reservation helps faculty book shared resources.', 'eSIM Project: currently in development.', 'Python, C and C++ are the core languages.', 'SECRET · 100+ LeetCode problems solved.'],
  ['Community Vertical Hydroponic Farming network.', 'Football is the weekend game.', 'Speaks Tamil, English and Malayalam.', 'Studying in Coimbatore, Tamil Nadu.', 'Core languages include Python, C and C++.', 'SECRET · 2nd Prize, Creatathon 2025.'],
  ['OpenCV, YOLOv8 and MediaPipe in the toolbox.', 'Git for every project.', 'B.E. CSE (AI & ML), Sri Eshwar College of Engineering.', 'Smart Waste Management is the flagship build.', 'The drowsiness demo lets you tune the eye-closure threshold.', 'SECRET · eSIM project is still in development.'],
  ['This universe runs on React, Three.js and WebAudio.', 'Competitive programming is a passion.', 'Creatathon 2025: 2nd Prize.', 'Contact: harikrishnanudt877@gmail.com', 'GitHub: harikrishnanudt877-art', 'SECRET · LeetCode: u/87785.'],
  ['Aspiring AI/ML and software engineer.', 'LinkedIn: harikrishnan-k-45a157365', 'Batch of 2025–2029.', 'Always building something new.', 'Engineering Intelligence. Building the Future.', 'SECRET · Thanks for exploring this universe!'],  ['Survey buoy one online.', 'Survey buoy two online.', 'Survey buoy three online.', 'Survey buoy four online.', 'Survey buoy five online.', 'SECRET · Observatory summit reached.'],
]
export interface Orb { id: string; world: number; x: number; z: number; y: number; fact: string; secret: boolean }
export const orbs: Orb[] = []
export const worldColliders: { x: number; z: number; r: number; zone: number; h: number }[] = []
export const stones: { world: number; lx: number; lz: number; r: number; h: number }[] = []
worlds.forEach((w, wi) => {
  for (let k = 0; k < 5; k++) {
    const a = k * 1.2566 + wi * 0.5
    const d = 20 + (k % 2) * 9
    orbs.push({ id: `${w.id}-o${k}`, world: wi, x: w.cx + Math.cos(a) * d, z: w.cz + Math.sin(a) * d, y: 1.4, fact: facts[wi][k], secret: false })
  }
  // hidden: climb three stepping stones to a high ledge
  const st = [[-8, -30, 1], [-3, -30, 2], [2, -30, 3], [9, -30, 3.2]]
  st.forEach(([lx, lz, h], i) => {
    const r = i === 3 ? 2.6 : 1.7
    stones.push({ world: wi, lx, lz, r, h })
    worldColliders.push({ x: w.cx + lx, z: w.cz + lz, r, zone: -1, h })
  })
  orbs.push({ id: `${w.id}-secret`, world: wi, x: w.cx + 9, z: w.cz - 30, y: 4.6, fact: facts[wi][facts[wi].length - 1], secret: true })
  worldColliders.push({ x: w.cx, z: w.cz, r: 3.6, zone: -1, h: 40 }) // centrepiece blocks the way
})
export interface HubPortal { world: number; x: number; z: number; rx: number; rz: number }
export const portals: HubPortal[] = worlds.map((_, i) => {
  const a = ((30 + 60 * i) * Math.PI) / 180
  return { world: i, x: Math.cos(a) * 15, z: Math.sin(a) * 15, rx: Math.cos(a) * 10, rz: Math.sin(a) * 10 }
})
export const returnPos = (w: number): [number, number] => [worlds[w].cx, worlds[w].cz + 36]
export const spawnPos = (w: number): [number, number] => [worlds[w].cx, worlds[w].cz + 26]

export const orbsIn = (collected: string[], w: number) => collected.filter((id) => id.startsWith(worlds[w].id + '-')).length
export function unlockHint(w: number): string {
  return w === 0 ? 'Recover 3 data shards in the Nexus zones to unlock.' : `Collect 4 orbs in ${worlds[w - 1].name} to unlock.`
}
export const isUnlocked = (w: number, collected: string[], shards: number) => (worlds[w].id === 'tidal' || (w === 0 ? shards >= 3 : orbsIn(collected, w - 1) >= 4))
export function walkableWorld(x: number, z: number): boolean {
  for (const w of worlds) if (Math.hypot(x - w.cx, z - w.cz) < WR - 0.8) return true
  return false
}
