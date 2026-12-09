# HK AI Universe v2 — MISSION: BUILDING INTELLIGENCE

## Story
The Intelligence Network has gone dark. You are the Explorer. Six systems must be restored.
Restoring each system unlocks a real chapter of Harikrishnan's engineering journey.
(The story is fictional framing; every fact shown is from the owner's profile.)

## Preserved architecture
zustand store · per-frame `engine` state · `layout.ts` world data · `content.ts` facts · panels/HUD/recruiter mode.

## Changes
| Area | Upgrade |
|---|---|
| Character | Procedural humanoid explorer: idle breathing, walk, run, jump/fall pose, visor, backpack core |
| Physics | Gravity + jump, collider heights (hop low barriers), coyote time, landing shake |
| Camera | Speed FOV, look-ahead, ground clamp, landing shake, cinematic intro & mission pushes |
| World | Central **Nexus** hub + 6 spokes + ring road, instanced skyline, six distinct set pieces |
| Missions | One per zone, objective tracker HUD, completion cinematic, final "Intelligence Online" ending |
| Sim | **Waste Sorting Sim** — conveyor, simulated vision boxes + confidence, robot arm (a game prop), manual override |
| Puzzles | Train-the-Neuron (perceptron), ML Pipeline order, Pair Finder; existing Model Match + Threshold Tuner |
| Meta | 14 achievements, discoveries, persistent progress (localStorage) |
| Audio | Procedural WebAudio: per-zone ambience, footsteps, jump, pickups, UI, warp. M to mute |
| Perf | Instancing, no shadows, DPR clamp (1.25 on touch), reduced particles on mobile |

## Honesty rules
Simulations are labelled as simulations. No metrics, accuracy or results are claimed for real projects.
3D assets are original procedural geometry (no external downloads, so load stays fast and offline-safe).

## Phases
1 Character/physics/camera/audio → 2 Story/missions/achievements/HUD → 3 Sim + puzzles → 4 Environments/hub → 5 Test + ZIP
