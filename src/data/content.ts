// All portfolio content lives here. Only facts supplied by the owner are used.
// Project "tags" are shown as "Related tech" — refine them to match each project exactly.

export type Game = 'relay' | 'match' | 'tuner' | 'archive' | 'waste' | 'neuron' | 'pipeline' | 'pairs' | 'demoDrowsy' | 'demoCampus' | 'demoEsim' | 'demoHydro'

export interface PanelData {
  id: string
  kicker: string
  title: string
  lines: string[]
  tags?: string[]
  tagsLabel?: string
  status?: string
  links?: { label: string; href: string }[]
  copy?: { label: string; value: string }
  game?: Game
}

export const profile = {
  name: 'Harikrishnan K.',
  role: 'Software Engineering Student',
  tagline: 'Aspiring Software Engineer',
  location: 'Coimbatore, India',
}

/** Resume PDF lives in /public/resume.pdf (replace the file to update it). */
export const resumeFile = `${import.meta.env.BASE_URL}resume.pdf`

export const links = {
  github: 'https://github.com/harikrishnanudt877-art',
  linkedin: 'https://www.linkedin.com/in/harikrishnan-k-45a157365',
  leetcode: 'https://leetcode.com/u/87785',
  email: 'harikrishnanudt877@gmail.com',
}

export const skillGroups = [
  { id: 't-lang', title: 'Languages', items: ['C', 'C++', 'Python', 'Java (Basic)', 'JavaScript (Basic)'] },
  { id: 't-ml', title: 'Machine Learning & Vision', items: ['Machine Learning', 'YOLOv8', 'OpenCV', 'MediaPipe', 'Dlib'] },
  { id: 't-web', title: 'Web & Data', items: ['React', 'TypeScript', 'FastAPI', 'MySQL', 'MongoDB'] },
]

export const projects = [
  {
    id: 'p-waste',
    title: 'Smart Waste Management System',
    subtitle: 'AI Vision · March 2026',
    text: 'An AI-powered waste monitoring solution built with Python and computer vision, with waste detection, monitoring and automated alerts.',
    tags: ['YOLOv8', 'OpenCV', 'Python'],
  },
  {
    id: 'p-drowsy',
    title: 'Driver Drowsiness Detection',
    subtitle: 'Computer Vision · December 2025',
    text: 'A real-time driver drowsiness detection system using Python and OpenCV: it detects eye closure from facial landmarks and raises automated alerts for driver fatigue.',
    tags: ['OpenCV', 'MediaPipe', 'Dlib', 'Python'],
  },
  {
    id: 'p-campus',
    title: 'Campus Faculty Resource Reservation System',
    subtitle: 'Full-stack Software',
    text: 'A software system for reserving faculty and campus resources.',
    tags: ['React', 'TypeScript', 'FastAPI', 'MySQL'],
  },
  {
    id: 'p-esim',
    title: 'eSIM',
    subtitle: 'In Development',
    text: 'Currently in development. No results are claimed yet — check back later.',
    tags: [] as string[],
    status: 'In development',
  },
  {
    id: 'p-hydro',
    title: 'Community Vertical Hydroponic Farming',
    subtitle: 'Community & Sustainability',
    text: 'A community-focused vertical hydroponic farming project.',
    tags: ['Hydroponics', 'Community'],
  },
]

export const education = [
  {
    id: 'edu-degree',
    title: 'B.E. Computer Science & Engineering (AI & ML)',
    lines: ['Sri Eshwar College of Engineering', '2025 – 2029', 'CGPA: 8.36'],
  },
  { id: 'edu-12', title: 'Higher Secondary (HSC)', lines: ['Score: 93%', '2024 – 2025'] },
  { id: 'edu-10', title: 'Secondary School (SSLC)', lines: ['Score: 84.2%', '2022 – 2023'] },
]

export const certifications = [
  { id: 'cert-dsa', title: 'DSA Using C & C++', issuer: 'Udemy · March 2026' },
  { id: 'cert-forage', title: 'Software Engineering Job Simulation', issuer: 'Forage · June 2026' },
]

export const achievements = [
  { id: 'creatathon', title: 'Second Prize — Creatathon 2025 (team project)' },
  { id: 'leetcode', title: '100+ LeetCode problems solved' },
  { id: 'contests', title: 'Coding competitions, technical quizzes and hackathons' },
]

export const zoneBlurbs = [
  'Meet the engineer behind the universe — identity, focus and mission.',
  'Every tower holds a skill group: languages, ML & vision, and web & data.',
  'Five projects live here. Step up to a pod to inspect each one.',
  'Education, CGPA and certifications, archived in the Academy.',
  'Awards and LeetCode progress. Collect data shards, then visit the Shard Archive.',
  'The way to reach me — GitHub, LinkedIn, LeetCode and email.',
]

export interface TokenData { id: string; zone: number; x: number; z: number; fact: string }

export const tokenFacts: Omit<TokenData, 'x' | 'z'>[] = [
  { id: 'k0a', zone: 0, fact: 'Harikrishnan K. is a software engineering student.' },
  { id: 'k0b', zone: 0, fact: 'Based in Coimbatore, India.' },
  { id: 'k0c', zone: 0, fact: 'Work spans AI vision and full-stack software.' },
  { id: 'k1a', zone: 1, fact: '15 skills across languages, ML & vision, and web & data.' },
  { id: 'k1b', zone: 1, fact: 'The vision toolkit: YOLOv8, OpenCV, MediaPipe and Dlib.' },
  { id: 'k1c', zone: 1, fact: 'Languages: C, C++, Python, Java and JavaScript.' },
  { id: 'k2a', zone: 2, fact: 'Five projects, from AI vision to sustainable farming.' },
  { id: 'k2b', zone: 2, fact: 'eSIM is still in development — shown honestly as such.' },
  { id: 'k2c', zone: 2, fact: 'Smart Waste Management applies AI vision to waste sorting.' },
  { id: 'k3a', zone: 3, fact: 'CGPA 8.36 in B.E. CSE (AI & ML).' },
  { id: 'k3b', zone: 3, fact: '12th grade score: 93%.' },
  { id: 'k3c', zone: 3, fact: 'Currently studying 2025 – 2029 at Sri Eshwar College of Engineering.' },
  { id: 'k4a', zone: 4, fact: 'Second Prize at Creatathon 2025.' },
  { id: 'k4b', zone: 4, fact: '100+ LeetCode problems solved.' },
  { id: 'k4c', zone: 4, fact: 'Certified: DSA Using C & C++ on Udemy.' },
  { id: 'k5a', zone: 5, fact: 'Completed the Software Engineering Job Simulation on Forage.' },
  { id: 'k5b', zone: 5, fact: 'GitHub handle: harikrishnanudt877-art.' },
  { id: 'k5c', zone: 5, fact: 'Open to connecting — the email pylon is right here.' },
]

const skillPanels: PanelData[] = skillGroups.map((g) => ({
  id: g.id,
  kicker: 'Neural City · Skills',
  title: g.title,
  lines: [`${g.items.length} skills in this tower.`],
  tags: g.items,
  tagsLabel: 'Skills',
}))

const projectGames: Record<string, Game> = {
  'p-waste': 'waste', 'p-drowsy': 'demoDrowsy', 'p-campus': 'demoCampus',
  'p-esim': 'demoEsim', 'p-hydro': 'demoHydro',
}
const projectPanels: PanelData[] = projects.map((p) => ({
  id: p.id,
  kicker: 'Innovation Lab · Project',
  title: p.title,
  lines: [p.subtitle, p.text],
  tags: p.tags,
  tagsLabel: 'Related tech',
  status: p.status,
  links: p.id === 'p-esim' ? undefined : [{ label: 'GitHub profile', href: links.github }],
  game: projectGames[p.id],
}))

/** Virtual demos shown in the Demo Theatre (Innovation world). */
const demoPanels: PanelData[] = [
  { id: 'demo-drowsy', kicker: 'Demo Theatre · Virtual demo', title: 'Drowsiness Detector', lines: ['Watch eye-closure detection work: hold the button (or let the auto demo run) and see the alert fire.'], game: 'demoDrowsy', links: [{ label: 'GitHub profile', href: links.github }] },
  { id: 'demo-waste', kicker: 'Demo Theatre · Virtual demo', title: 'Smart Waste Sorter', lines: ['Sort the waste yourself, like the AI vision system does.'], game: 'waste', links: [{ label: 'GitHub profile', href: links.github }] },
  { id: 'demo-campus', kicker: 'Demo Theatre · Virtual demo', title: 'Campus Reservation System', lines: ['Request a slot as faculty, then approve it as admin. Try booking a taken slot to see conflict detection.'], game: 'demoCampus', links: [{ label: 'GitHub profile', href: links.github }] },
  { id: 'demo-esim', kicker: 'Demo Theatre · Virtual demo', title: 'eSIM Activation (in development)', lines: ['A walk-through of the activation flow being built.'], game: 'demoEsim', status: 'In development' },
  { id: 'demo-hydro', kicker: 'Demo Theatre · Virtual demo', title: 'Hydroponics Monitor', lines: ['Tune pH, temperature and light and watch plant health respond.'], game: 'demoHydro', links: [{ label: 'GitHub profile', href: links.github }] },
]

export const panels: Record<string, PanelData> = Object.fromEntries(
  (
    [
      {
        id: 'relay', kicker: 'Achievement Arena · Physics challenge', title: 'Power the relay',
        lines: ['Launch the energy cell over the wall and land it in the green receiver. A higher arc clears the wall. A softer landing keeps the cell inside.'], game: 'relay'
      },
      {
        id: 'core',
        kicker: 'AI Core · Identity',
        title: profile.name,
        lines: [
          `${profile.role}.`,
          `${profile.tagline}, based in ${profile.location}.`,
          'Pursuing B.E. Computer Science & Engineering (AI & ML) at Sri Eshwar College of Engineering, 2025 – 2029.',
        ],
      },
      {
        id: 'brief',
        kicker: 'AI Core · Mission Brief',
        title: 'What I build',
        lines: [
          'My work spans two fronts: computer vision and full-stack software.',
          'The project list runs from AI vision to a campus reservation system and community hydroponics.',
        ],
        tags: ['Software Engineering', 'AI/ML', 'Computer Vision', 'Full-stack'],
        tagsLabel: 'Focus',
      },
      {
        id: 'map',
        kicker: 'AI Core · Journey Map',
        title: 'Six zones to explore',
        lines: [
          '1 · AI Core — identity',
          '2 · Neural City — skills',
          '3 · Innovation Lab — projects',
          '4 · Knowledge Academy — education & certifications',
          '5 · Achievement Arena — awards & LeetCode',
          '6 · Connection Portal — contact',
          'Use keys 1–6 or the top bar to warp.',
        ],
      },
      ...skillPanels,
      {
        id: 'match',
        kicker: 'Neural City · Mini-game',
        title: 'Model Match',
        lines: ['Match each task to the tool or technology that fits it.'],
        game: 'match',
      },
      ...projectPanels,
      ...demoPanels,
      {
        id: 'tuner',
        kicker: 'Innovation Lab · Concept demo',
        title: 'Threshold Tuner',
        lines: ['An interactive concept demo of eye-closure logic, using synthetic data.'],
        game: 'tuner',
      },
      {
        id: 'neuron',
        kicker: 'Neural City · AI puzzle',
        title: 'Neuron Trainer',
        lines: ['Tune a single neuron’s weights and bias until it separates the two classes.'],
        game: 'neuron',
      },
      {
        id: 'pipeline',
        kicker: 'Knowledge Academy · AI puzzle',
        title: 'Rebuild the ML Pipeline',
        lines: ['Put the stages of a machine-learning workflow back in order.'],
        game: 'pipeline',
      },
      {
        id: 'pairs',
        kicker: 'Achievement Arena · Coding puzzle',
        title: 'Pair Finder',
        lines: ['A classic array problem: find the two numbers that add up to the target.'],
        game: 'pairs',
      },
      ...education.map((e) => ({
        id: e.id,
        kicker: 'Knowledge Academy · Education',
        title: e.title,
        lines: e.lines,
      })),
      ...certifications.map((c) => ({
        id: c.id,
        kicker: 'Knowledge Academy · Certification',
        title: c.title,
        lines: [`Issued via ${c.issuer}.`],
      })),
      {
        id: 'creatathon',
        kicker: 'Achievement Arena · Award',
        title: 'Second Prize — Creatathon 2025',
        lines: ['Recognised with the Second Prize at Creatathon 2025.'],
      },
      {
        id: 'leetcode',
        kicker: 'Achievement Arena · LeetCode',
        title: '100+ problems solved',
        lines: ['Consistent problem-solving practice on LeetCode.'],
        links: [{ label: 'Open LeetCode profile', href: links.leetcode }],
      },
      {
        id: 'archive',
        kicker: 'Achievement Arena · Shard Archive',
        title: 'Recovered data shards',
        lines: ['Every data shard you find reveals one fact. Your collection appears below.'],
        game: 'archive',
      },
      {
        id: 'gh',
        kicker: 'Connection Portal · GitHub',
        title: 'GitHub',
        lines: ['Code and projects.'],
        links: [{ label: 'Open GitHub', href: links.github }],
      },
      {
        id: 'li',
        kicker: 'Connection Portal · LinkedIn',
        title: 'LinkedIn',
        lines: ['Professional profile and network.'],
        links: [{ label: 'Open LinkedIn', href: links.linkedin }],
      },
      {
        id: 'lc',
        kicker: 'Connection Portal · LeetCode',
        title: 'LeetCode',
        lines: ['Problem-solving profile.'],
        links: [{ label: 'Open LeetCode', href: links.leetcode }],
      },
      {
        id: 'mail',
        kicker: 'Connection Portal · Email',
        title: 'Say hello',
        lines: [links.email],
        links: [{ label: 'Send an email', href: `mailto:${links.email}` }, { label: 'Download resume (PDF)', href: resumeFile }],
        copy: { label: 'Copy address', value: links.email },
      },
    ] as PanelData[]
  ).map((p) => [p.id, p]),
)
