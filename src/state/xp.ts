/** XP / level helpers (kept dependency-free so the store, HUD and mini-games can all import it). */
export const SKY_TOTAL = 12

/** Level n -> n+1 costs 80 + 40·(n-1) XP. */
export function xpInfo(xp: number) {
  let level = 1
  let left = Math.max(0, Math.floor(xp))
  let need = 80
  while (left >= need) { left -= need; level++; need = 80 + (level - 1) * 40 }
  return { level, into: left, need }
}

const TITLES = ['Rookie', 'Explorer', 'Builder', 'Debugger', 'Engineer', 'Architect', 'Legend']
export const titleFor = (level: number) => TITLES[Math.min(TITLES.length - 1, Math.max(0, level - 1))]
