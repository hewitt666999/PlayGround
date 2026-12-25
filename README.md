# Nibiru 43.0 • GOD WAR

A complete, self-contained browser arena game built from the supplied HTML attachment. Everything — 26 heroes, painted arena art, fonts, procedural music/SFX, the 3D hero workshop and the Dragon Trial — lives in a single `index.html` with no build step or runtime dependencies.

## Features
- **Lobby & roster:** 26 illustrated heroes across four pages, hero profiles, ability tooltips and a searchable gallery.
- **3D character workshop:** orbitable WebGL/software-rendered figure with pose previews (Postoj, Běh, Útok, Kouzlo, Skok, Zásah) and a toggle back to the painted illustration.
- **Arena battles:** 1v1, 3v3 and 5v5 against bots; four rulesets (Dobývání, Bleskovka, Relikvie, Přežití); three difficulty levels; nine selectable arena biomes; adaptive graphics quality.
- **Progression inside a match:** XP and levels, four hero skills, talents from level 4, a gold-funded forge, jungle guardians, buffs, streaks and timed world events.
- **Dragon Trial:** a 90-second boss fight against Morghar with telegraphed strikes and breath attacks.
- **Touch + keyboard:** responsive layout for phones, tablets and desktop, with a virtual stick, attack button and skill wheel on touch devices.
- **Persistence:** preferences, records, quality and accessibility settings are stored in `localStorage`.

## Controls
- **Desktop:** WASD/arrows or click to move. `Q` `W` `E` `R` or skill icons to cast, hold `Space` to chase/attack, `F` forge, `T` talent, `Z` camera, `B` recall, `Tab` scoreboard, `Esc` pause, `M` mute.
- **Mobile/tablet:** left virtual stick to move, tap the world to move/aim, hold the sword to chase, tap or drag skills to aim, and use the on-screen pause/settings buttons. Safe-area insets and gesture suppression are applied.

## Scripts
- `bash start.sh` — repeatable startup: serves the static build in the foreground on `PORT` (default `3000`) through the OMGithub runtime, writes `deployment-output.json`, and times the command.
- `CAPTURE_URL=http://localhost:3000 CAPTURE_DIR=../captures bash capture.sh` — Playwright capture that opens the game in desktop (1440×900) and mobile (390×844, touch) viewports, enters a live match via **Do bitvy**, checks the lobby, battle canvas, skill bar and mobile controls, and writes `final-desktop.png` and `final-mobile.png` outside the source tree. Exits `75` on temporary browser/navigation failures and `1` on script or rendering defects.

Without the runtime, serve the folder with any static server, e.g. `python3 -m http.server 3000`.

## Source layout
- `index.html` — the complete built game (HTML, CSS, JavaScript, embedded fonts and images).
- `scripts/capture.mjs` — Playwright verification/capture helper used by `capture.sh`.
- `start.sh`, `capture.sh`, `startup.sh` — lifecycle entry points.

## Notes
- Requires a modern browser with Canvas 2D and (optionally) WebGL. If WebGL is unavailable the 3D workshop falls back to a software renderer and the arena uses Canvas 2D.
- The playing interface is in Czech, matching the supplied game.

---

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/hewitt666999/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/hewitt666999/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/hewitt666999/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/hewitt666999/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/hewitt666999/PlayGround).
- 🛠️ [Check build runs](https://github.com/hewitt666999/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/hewitt666999/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/hewitt666999).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->
