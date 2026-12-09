// Cinematic recruiter experience — chapter structure.
// Facts come from ./content.ts (owner-supplied). Nothing is invented here.
// OPTIONAL owner-supplied fields (render only when filled in):
//   • resumeUrl                      → shows a "Resume" button in Chapter 4
//   • projectExtras[id].contribution → shows a "My contribution" block on that project
import { projects, skillGroups, education, certifications, achievements, links, resumeFile } from './content'

export const resumeUrl = resumeFile // /public/resume.pdf — replace the file to update it

export type VisualId = 'waste' | 'drowsy' | 'esim' | 'campus' | 'hydro'

export interface ProjectExtra { visual: VisualId; accent: string; contribution?: string }
export const projectExtras: Record<string, ProjectExtra> = {
  'p-waste':  { visual: 'waste',  accent: '#72e5bd' },
  'p-drowsy': { visual: 'drowsy', accent: '#8ce8ff' },
  'p-esim':   { visual: 'esim',   accent: '#ffb86b' },
  'p-campus': { visual: 'campus', accent: '#9aa8ff' },
  'p-hydro':  { visual: 'hydro',  accent: '#5eead4' },
}
// Display order for Chapter 3 (waste, drowsiness, eSIM first, as requested)
export const buildOrder = ['p-waste', 'p-drowsy', 'p-esim', 'p-campus', 'p-hydro']
export const buildProjects = buildOrder
  .map((id) => projects.find((p) => p.id === id))
  .filter((p): p is (typeof projects)[number] => !!p)
  .map((p) => ({ ...p, ...projectExtras[p.id] }))

export const chapters = [
  { id: 'identity', n: '01', title: 'Identity', label: 'THE CREATOR', p: 0 },
  { id: 'mind', n: '02', title: 'The Mind', label: 'THE MIND', p: 0.24 },
  { id: 'builder', n: '03', title: 'The Builder', label: 'THE BUILDER', p: 0.575 },
  { id: 'next', n: '04', title: 'The Next Chapter', label: 'THE NEXT CHAPTER', p: 0.88 },
]

// Chapter 2 — one step per camera stop. `rings` = which skill rings glow in 3D (indexes into skillGroups)
export const mindSteps = [
  { id: 'edu', kicker: 'EDUCATION', title: 'Where the foundation is built', rings: [] as number[] },
  { id: 'lang', kicker: 'PROGRAMMING LANGUAGES', title: skillGroups[0].title, rings: [0] },
  { id: 'ml', kicker: 'AI · MACHINE LEARNING · VISION', title: skillGroups[1].title, rings: [1] },
  { id: 'web', kicker: 'WEB · DATA', title: 'Build and ship', rings: [2] },
]

export { skillGroups, education, certifications, achievements, links }
