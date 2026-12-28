# NIYAM: The Hollow Realms

NIYAM is a third-person 3D survival/action game prototype designed mobile-first.

## Current playable prototype

- Character setup: male/female presentation choice, character name, outfit colour.
- Lobby screen and three selectable ruined-city environments.
- Third-person 3D training match with ruined buildings, rubble and a monster enemy.
- Basic movement, attack, health, XP and level progression.
- Rule creation panel with an in-game virtual keyboard.
- Supported starter rules: fire, speed, gravity and freeze.
- Rule slots unlock at levels 1, 5, 10 and 15.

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

These remain prototype mechanics. Networked PvP/PvE hit checks are validated by the room server, but player movement, level progression, rule effects and local training targets are not yet fully authoritative.


## Multiplayer milestone (transport prototype)

- Added `worker/index.js`: Cloudflare Durable Object room service, one room per selected city map.
- Added `wrangler.toml`: Durable Object binding and SQLite-backed class migration.
- Added a lobby field to enter a deployed Worker URL and connect over WebSocket.
- Added remote player avatar rendering and position/rotation/level/rule state synchronization.
- Added `MULTIPLAYER.md` with deployment and two-device testing instructions.

**Live test endpoint:** the Worker is deployed on Cloudflare and its workers.dev subdomain is enabled. The game lobby pre-fills the endpoint. The test service supports same-map movement sync, shared monster state, server-validated PvE/PvP hit events, and a synchronized match countdown. It does not yet implement accounts, persistent player saves, authoritative movement, robust anti-cheat, or matchmaking across separate map rooms.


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
