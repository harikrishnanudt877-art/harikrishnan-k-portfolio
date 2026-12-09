# HK AI Universe — Harikrishnan K.

A playable 3D portfolio: six explorable zones, collectible tokens, two mini-games, a guided tour and a recruiter skip mode.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Controls
WASD / arrows move · Shift sprint · drag to orbit, wheel to zoom · E / Enter / click to inspect · 1–6 warp · H help · Esc close.
Touch: left joystick, drag to look, Inspect button.

## Edit content
All text, links and facts live in `src/data/content.ts`. World layout is in `src/world/layout.ts`.
Project "Related tech" tags are inferred from your skills list — edit them to match each project exactly.
Nothing outside your brief (no results, metrics or dates) is displayed.

## Structure
src/data/content.ts  · portfolio facts
src/world/*          · layout, World (zones, gates, tokens), Player + camera
src/state/*          · zustand store, per-frame engine state, actions (warp, tour)
src/ui/*             · HUD, panels, boot, recruiter view, mini-games, input

---
## v2 — MISSION: BUILDING INTELLIGENCE
- Animated explorer (idle / walk / run / jump), gravity, hop onto pedestals, speed-reactive camera, landing shake.
- Story intro, six missions (one per zone) with objective tracker + compass, achievements (14), discoveries, ending.
- Playable **Smart Waste Sorting simulation** (Innovation Lab → Smart Waste pod): gantry robot, simulated vision boxes + confidence, manual override. Labelled as a simulation.
- AI puzzles: Neuron Trainer, ML Pipeline, Pair Finder, Model Match, Threshold Tuner.
- Nexus city hub with spokes to all six zones, instanced skyline, air traffic, per-zone set pieces.
- Procedural WebAudio (M to mute). Keys: Space jump · Shift run · J mission log · 1–6 warp · E inspect.
- Test hook: add `?debug` to the URL to expose `window.__hk` (player/cam/store) for automated tests.
- Reset progress: Mission Log → Reset progress.

## v2.1 — Cinematic visuals
Bloom + ACES tone-mapping + vignette + film grain + chromatic aberration (spikes on warp), image-based lighting from procedural light panels,
mirror-wet reflective floors, procedural nebula sky with ringed planet and megastructure, volumetric light shafts, ground mist,
fresnel/scanline hologram shader, instanced skyline + air traffic, letterbox cinematics, live orbit title screen.
**FX button** (top bar) cycles High → Balanced → Off; it also auto-reduces if the frame rate stays low. Mobile starts on Balanced.
URL `?fx=high|low|off` forces a level (and disables auto-reduce).

---
## v3.0 — MULTI-WORLD UNIVERSE (phase 1)
Five new worlds, each its own island ~620 units from the Nexus, reached through portals standing in the Nexus hub (and the ◈1–◈5 chips in the top bar):
Cyberpunk Metropolis · Nature Realm · Innovation Universe · Creative Dimension · Space Frontier.
- **Cinematic travel**: FOV punch, chromatic aberration, camera pull-back, fade, arrival chime (`travelWorld` in `src/state/actions.ts`).
- **Unlock by exploring**: Cyberpunk opens after 3 Nexus data shards; every next world opens after 4 of 6 orbs in the previous one.
- **Collectibles**: 6 orbs per world (5 in the open + 1 secret on a ledge reached by jumping up three stepping stones). Each shows a real fact from your profile. Progress is saved.
- **Per-world identity**: sky tint, fog, light colour, architecture, ambience bed, generative music and footstep surface.
- **Sound**: reverb + compressor, FM bell pickups (pentatonic, rises with each orb), secret fanfare, unlock chord, locked-portal thud, travel whoosh/boom/chime, UI hover/click, per-world music and ambience. **M** mutes.
- Only the world you are in is mounted, so performance stays at Nexus level.

Edit worlds / orb facts / unlock rules: `src/world/universe.ts` · scenery: `src/world/Worlds.tsx` · audio: `src/state/audio.ts`.

### Roadmap (not built yet)
Phase 2: per-world missions & mini-games, more hidden paths, vehicles (hoverbike / ship). Phase 3: separate cinematic recruiter portfolio site (scroll-driven), shared content from `src/data/content.ts`.


## Cinematic recruiter profile upgrade

The recruiter profile now uses a six-chapter scroll experience:
1. Identity / cinematic hero
2. Professional focus interstitial
3. About
4. Capabilities
5. Selected work
6. Education, recognition and contact

It includes a scroll progress line, active chapter navigation, animated ambient lighting, a floating monogram, hover depth on project/skill cards, responsive mobile layouts, and reduced-motion accessibility support.

Run locally:
```bash
npm install
npm run dev
```

Production build:
```bash
npm run build
```
