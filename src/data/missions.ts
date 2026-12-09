// Story framing is fictional; every "discovery" only restates facts from the owner's profile.
export interface Objective {
  id: string
  text: string
  kind: 'inspect' | 'solve'
  need: string[] // item ids
  count?: number // how many of `need` are required (default: all)
}
export interface Mission {
  zone: number
  title: string
  story: string
  objectives: Objective[]
  discovery: { title: string; text: string }
}

export const STORY = [
  'The Intelligence Network has gone dark.',
  'Six core systems are offline — identity, skills, projects, knowledge, proof and connection.',
  'You are the Explorer. Restore each system and the story of the engineer who built it will come back online.',
]

export const missions: Mission[] = [
  {
    zone: 0,
    title: 'Boot the Core',
    story: 'The Intelligence Core is dormant. Interface with its three consoles.',
    objectives: [
      { id: 'o0a', text: 'Interface with the Intelligence Core', kind: 'inspect', need: ['core'] },
      { id: 'o0b', text: 'Read the Mission Brief', kind: 'inspect', need: ['brief'] },
      { id: 'o0c', text: 'Open the Journey Map', kind: 'inspect', need: ['map'] },
    ],
    discovery: { title: 'Identity restored', text: 'Harikrishnan K. — AI/ML Developer & Software Engineer, based in Coimbatore, India.' },
  },
  {
    zone: 1,
    title: 'Rewire the Network',
    story: 'Four skill towers have lost power. Inspect them, then train the neuron to bring the grid back.',
    objectives: [
      { id: 'o1a', text: 'Inspect all three skill towers', kind: 'inspect', need: ['t-lang', 't-ml', 't-web'] },
      { id: 'o1b', text: 'Train the Neuron (puzzle)', kind: 'solve', need: ['neuron'] },
    ],
    discovery: { title: 'Skill matrix online', text: '15 skills across languages, ML & computer vision, and web & data.' },
  },
  {
    zone: 2,
    title: 'Calibrate the Lab',
    story: 'The Lab’s sorting line is jammed. Study the projects, then clear the conveyor yourself.',
    objectives: [
      { id: 'o2a', text: 'Inspect any 3 project pods', kind: 'inspect', need: ['p-waste', 'p-drowsy', 'p-campus', 'p-esim', 'p-hydro'], count: 3 },
      { id: 'o2b', text: 'Complete a Waste Sorting run', kind: 'solve', need: ['p-waste'] },
    ],
    discovery: { title: 'Project archive unlocked', text: 'Five projects: AI vision, drowsiness detection, a reservation system, eSIM (in development) and community hydroponics.' },
  },
  {
    zone: 3,
    title: 'Restore the Archive',
    story: 'The Academy’s records are scattered. Recover them and rebuild the ML pipeline.',
    objectives: [
      { id: 'o3a', text: 'Recover all four records', kind: 'inspect', need: ['edu-degree', 'edu-12', 'cert-dsa', 'cert-forage'] },
      { id: 'o3b', text: 'Rebuild the ML Pipeline (puzzle)', kind: 'solve', need: ['pipeline'] },
    ],
    discovery: { title: 'Knowledge restored', text: 'B.E. CSE (AI & ML) at Sri Eshwar College of Engineering, 2025–2029, CGPA 8.36; 12th 93%; DSA (Udemy) and Software Engineering Simulation (Forage).' },
  },
  {
    zone: 4,
    title: 'Win the Arena',
    story: 'The Arena’s scoreboard is blank. Verify the record and solve the challenge.',
    objectives: [
      { id: 'o4a', text: 'Inspect the Creatathon podium and the LeetCode board', kind: 'inspect', need: ['creatathon', 'leetcode'] },
      { id: 'o4b', text: 'Solve Pair Finder (puzzle)', kind: 'solve', need: ['pairs'] },
    ],
    discovery: { title: 'Proof of work', text: 'Second Prize at Creatathon 2025 and 100+ LeetCode problems solved.' },
  },
  {
    zone: 5,
    title: 'Open the Portal',
    story: 'The last system is the connection. Power all four pylons.',
    objectives: [{ id: 'o5a', text: 'Activate all four pylons', kind: 'inspect', need: ['gh', 'li', 'lc', 'mail'] }],
    discovery: { title: 'Connection established', text: 'GitHub, LinkedIn, LeetCode and email are now live — the network is reachable.' },
  },
]

export interface ObjState { obj: Objective; done: boolean; have: number; total: number }
export function objectiveStates(m: Mission, visited: string[], solved: string[]): ObjState[] {
  return m.objectives.map((obj) => {
    const pool = obj.kind === 'inspect' ? visited : solved
    const have = obj.need.filter((n) => pool.includes(n)).length
    const total = obj.count ?? obj.need.length
    return { obj, have: Math.min(have, total), total, done: have >= total }
  })
}
export const missionDone = (m: Mission, visited: string[], solved: string[]) => objectiveStates(m, visited, solved).every((o) => o.done)

export interface Ctx {
  collected: number
  totalTokens: number
  visited: string[]
  solved: string[]
  zonesSeen: number[]
  completed: number[]
  distance: number
  runMeters: number
  jumps: number
}
export interface Achievement { id: string; title: string; desc: string; test: (c: Ctx) => boolean }

export const achievements: Achievement[] = [
  { id: 'first-steps', title: 'First Steps', desc: 'Walk 20 metres.', test: (c) => c.distance >= 20 },
  { id: 'sprinter', title: 'Sprinter', desc: 'Run 100 metres.', test: (c) => c.runMeters >= 100 },
  { id: 'hop', title: 'Hop Skip', desc: 'Jump 5 times.', test: (c) => c.jumps >= 5 },
  { id: 'inspector', title: 'Inspector', desc: 'Inspect 10 objects.', test: (c) => c.visited.length >= 10 },
  { id: 'cartographer', title: 'Cartographer', desc: 'Visit all six zones.', test: (c) => c.zonesSeen.length >= 6 },
  { id: 'collector', title: 'Shard Collector', desc: 'Collect 6 data shards.', test: (c) => c.collected >= 6 },
  { id: 'hoarder', title: 'Full Archive', desc: 'Collect every data shard.', test: (c) => c.collected >= c.totalTokens },
  { id: 'neuron', title: 'Neural Spark', desc: 'Train the neuron.', test: (c) => c.solved.includes('neuron') },
  { id: 'sorter', title: 'Clean Sweep', desc: 'Complete a Waste Sorting run.', test: (c) => c.solved.includes('p-waste') },
  { id: 'pipeline', title: 'Pipeline Architect', desc: 'Rebuild the ML pipeline.', test: (c) => c.solved.includes('pipeline') },
  { id: 'pairs', title: 'Pair Programmer', desc: 'Solve Pair Finder.', test: (c) => c.solved.includes('pairs') },
  { id: 'match', title: 'Model Matcher', desc: 'Score 4+ in Model Match.', test: (c) => c.solved.includes('match') },
  { id: 'first-mission', title: 'System Restored', desc: 'Complete your first mission.', test: (c) => c.completed.length >= 1 },
  { id: 'restorer', title: 'Intelligence Online', desc: 'Complete all six missions.', test: (c) => c.completed.length >= 6 },
]
