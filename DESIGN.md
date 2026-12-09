# HK AI Universe — Design Spec

## World
Six zones sit on a hexagonal ring (radius 90 units). Each zone is a 26-unit-radius platform.
Neighbouring zones are joined by walkable pathways, and each zone has two portal pads
(forward / return) beside the pathway gates for a cinematic warp.

| # | Zone | Content | Interactables |
|---|------|---------|---------------|
| 1 | AI Core | Identity | Intelligence Core, Mission Brief, Journey Map |
| 2 | Neural City | Skills | 4 skill towers, "Model Match" mini-game |
| 3 | Innovation Lab | Projects | 6 project pods, "Threshold Tuner" concept demo |
| 4 | Knowledge Academy | Education & certs | Degree, 12th, 2 certificates |
| 5 | Achievement Arena | Awards, LeetCode | Creatathon podium, LeetCode board, Token Archive |
| 6 | Connection Portal | Contact | GitHub, LinkedIn, LeetCode, Email pylons |

## Camera
Third-person follow camera. Drag (mouse or touch) orbits, wheel zooms. When a panel opens the
camera pushes in; on entry the camera performs an intro sweep; on warp the FOV punches out
while the screen fades, the player teleports, then the FOV settles.

## Controls
WASD / arrows move · Shift sprint · E inspect · Esc close · 1–6 warp · H help · drag to orbit.
Mobile: left joystick, right-side drag, on-screen Inspect button.

## Gameplay
18 collectible tokens (3 per zone), each revealing one fact from the profile.
Two optional mini-games. A guided tour. A recruiter mode that skips the game entirely.

## Content rule
Only facts supplied by the owner are shown. Project descriptions make no result claims.
Tags on project panels are labelled "Related tech" — edit `src/data/content.ts` to refine.

## Performance
One point light, instanced geometry, no shadows, DPR clamp 1.6, lazy-loaded world,
labels rendered only for the active zone.
