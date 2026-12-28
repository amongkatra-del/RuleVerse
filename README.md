# NIYAM: The Hollow Realms

NIYAM is a third-person 3D survival/action game prototype designed mobile-first.

## Current playable prototype

- Character setup: male/female presentation choice, character name, outfit colour.
- Lobby screen and three selectable ruined-city environments.
- Third-person 3D training match with ruined buildings, rubble and a monster enemy.
- Basic movement, attack, health, XP and level progression.
- Rule creation panel with an in-game virtual keyboard.
- Supported starter rules: fire, speed, gravity and freeze.
- The local Rule Book stores multiple numbered rules (for example, #001 and #002); the current prototype supports fire, speed, freeze, gravity and shadow effects.

## Run locally

Open `index.html` in a modern browser with an internet connection. The Three.js library is loaded from jsDelivr, so the first prototype requires internet access.

## Important development status

The game client is still a prototype. A Cloudflare Durable Object room service is deployed for same-map player presence, movement synchronization, shared monster encounters, server-validated PvE/PvP hit checks, and a shared five-second match countdown. Countdown state is stored and resets when the last player leaves. This is not production matchmaking; accounts, saved player progression, authoritative movement, robust anti-cheat, full monster pathfinding, and Android packaging remain incomplete.

## Roadmap

1. Improve the 3D character, animation, combat feedback and map collision.
2. Build secure account and progression persistence.
3. Expand and test authoritative multiplayer sessions, matchmaking, player synchronization and PvP.
4. Add multiple monster types, boss encounters, balanced maps and party/lobby flow.
5. Expand the safe custom-rule system with server-side validation, cooldowns and balance limits.
6. Test on Android devices and package for distribution.


## Latest gameplay improvements

- Added jump control and keyboard Space support.
- Added basic collision checks so the player cannot walk through building blocks.
- Improved melee range and hit feedback.
- Added local training targets that can be defeated for XP (not networked PvP players).
- Added distinct procedural layout variations for the three selected city maps.
- Expanded the first rule effects: Fire improves hit damage, Speed improves movement, Freeze temporarily stops monster movement, Gravity slows the monster, and Shadow is a prototype stealth effect.

These remain prototype mechanics. Networked PvP/PvE hit checks are validated by the room server, but player movement is client-reported but now bounded by server elapsed-time limits and dodge cooldowns; the server still does not run a fully authoritative physics simulation. Level progression is stored per browser/device profile. Local training targets remain offline-only.


## Multiplayer milestone (transport prototype)

- Added `worker/index.js`: Cloudflare Durable Object room service, one room per selected city map.
- Added `wrangler.toml`: Durable Object binding and SQLite-backed class migration.
- Added a lobby field to enter a deployed Worker URL and connect over WebSocket.
- Added remote player avatar rendering and position/rotation/level/rule state synchronization.
- Added `MULTIPLAYER.md` with deployment and two-device testing instructions.

**Live test endpoint:** the Worker is deployed on Cloudflare and its workers.dev subdomain is enabled. The game lobby pre-fills the endpoint. The test service supports same-map movement sync, shared monster state, server-validated PvE/PvP hit events, and a synchronized match countdown. It does not yet implement accounts, persistent player saves, full authoritative physics, account login/recovery, production anti-cheat, or matchmaking across separate map rooms. Public player snapshots now omit private device save IDs.


## Shared online room features

- One Cloudflare Durable Object room per city map, so players in different countries can meet when they choose the same map and Worker endpoint.
- Server-synchronized player presence and movement state.
- Shared monster position and health, with server-checked player damage and monster attacks.
- Server-controlled five-second countdown: one player starts it, all connected players receive the same countdown and match-start event.
- Countdown state survives a room instance restart and resets after the last player disconnects.

See [MULTIPLAYER.md](MULTIPLAYER.md) for the two-phone test steps. This is an early test prototype, not a production-ready public multiplayer game.


## Persistent player progress (prototype)

Online XP and levels are stored in a separate Cloudflare Durable Object profile namespace, so they are shared across all three city maps for the same browser/device save ID. The browser keeps that save ID in local storage. Clearing browser data or switching devices will lose access to this prototype profile; there is no account login or account recovery yet. Do not treat this as secure account authentication or a production anti-cheat system.


## NIYAM animated dimension milestone

The current feature branch `niyam-4d-dimensions` adds an initial five-realm system:

- **Normal:** baseline world physics.
- **Nightmare:** darker atmosphere and faster monsters.
- **Reverse:** reversed movement input and altered gravity.
- **Echo:** slower movement and lighter gravity.
- **Void:** low gravity, deep darkness and a distinct rift palette.

The in-game Dimension Shift panel lets a player change realms. The selected realm is synchronized and persisted by the Cloudflare Durable Object room service. The dimensional rift is animated locally.

This is a first gameplay systems milestone. It is not a finished fourth-spatial-dimension simulation, a full anime asset pipeline, or a production-ready AAA game. High-quality character/monster assets, richer animation, additional realms and full multiplayer authority remain planned work.


## NIYAM polish and gameplay reliability (feature branch `niyam-polish-fixes`)

This branch contains a reliability pass that is under automated review before it is merged into `main`:

- The match can be exited to the lobby and entered again. The player's lobby-return spawn and cleared active rule are synchronized to the room server.
- Desktop weapon controls no longer cover the main gameplay action row; touch controls keep their mobile layout.
- The Rule Book stores multiple entries with permanent local IDs such as `#001`, `#002`, including Hindi names and repeated effect types. It supports activation, deactivation, deletion and an eight-second activation cooldown. The supported effects now include fire, speed, freeze, gravity, shadow, shield (blocks monster/PvP damage during its duration) and heal (restores up to 35 HP).
- The Rule Book is saved in browser local storage and migrated from the earlier rule list. It is not yet cloud-synced between devices.
- Nightmare, Reverse, Echo and Void now each have a distinct set of animated procedural environmental structures in addition to their realm-specific atmosphere and world tint.
- Multiplayer public snapshots exclude the private browser/device save key. Movement packets are limited by server elapsed time, and dodge and rule activation have server-side cooldown checks.
- Multiplayer city rooms accept up to five connections; additional sockets are rejected with a retry response. Server movement and rule parameter clamps have direct unit tests.
- A new `rule-compiler.cjs` produces a versioned, structured rule specification from supported Hindi/English phrases. It checks one effect at a time, rejects unsupported targets and automatic conditions, and caps duration/range.
- The room server independently clamps the compiled duration and effect range; Freeze and Gravity now respect the selected range on the server.
- An optional Cloudflare Workers AI endpoint uses Gemma 4 to interpret phrases the local parser does not understand. It has strict server allow-list/target validation, a five-requests-per-minute per-IP limit and restricted CORS.
- AI is disabled by default (`RULE_AI_ENABLED = "false"`) to avoid unexpected inference/billing. To enable it, review Cloudflare Workers AI usage first, set the Worker variable to `true`, and deploy the Worker. If disabled/unavailable, the seven-power local parser remains active.
- The touch layout includes a landscape-specific placement for the lock-target control so it no longer blocks the Rule Book button.
- Automated checks cover Worker privacy/validation, compiler parsing and rejection cases, server-side rule range, browser startup, all five realms, Rule Book IDs/Unicode and rematch flow.

## Android install (PWA)

The feature branch now includes a web-app manifest, NIYAM portal icon, and service worker. Once this branch is published at a public **HTTPS** URL:

1. Open the published game URL in Chrome on Android.
2. Open Chrome's **⋮** menu and choose **Install app** or **Add to Home screen** (the label varies by Chrome/device version).
3. Launch NIYAM from the new home-screen icon. The app opens in its own standalone window.

This is an installable web app, **not an Android APK** and not a Play Store release. The repository now has a GitHub Pages workflow (`.github/workflows/pages.yml`) that can publish the static client after the tested feature PR is merged and GitHub Pages is enabled with **Settings → Pages → Source: GitHub Actions**. The resulting HTTPS site is the install URL. The service worker caches the game shell and best-effort caches Three.js from its CDN. Offline gameplay is not guaranteed until the 3D engine and required files have all been cached successfully.

**Important boundaries:** this is still a browser-based Three.js prototype. The current compiler supports only seven allow-listed powers (Fire, Speed, Freeze, Gravity, Shadow, Shield and Heal); it cannot create arbitrary effects, affect arbitrary objects/players, or interpret automatic conditions. Characters and monsters use procedural anime-inspired face/hair/armor geometry with physically based materials and cinematic lighting; they are not imported high-detail rigged production assets. Multiplayer has server-side range/duration checks and bounded movement, but still lacks real account authentication, account recovery, fully authoritative physics, production matchmaking, abuse monitoring and load testing. Feature-branch Worker changes must be deployed to Cloudflare separately; the live test Worker is not automatically updated by GitHub commits.
