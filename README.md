# RuleVerse

RuleVerse is a third-person 3D survival/action game prototype designed mobile-first.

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

This is a single-player local prototype. The lobby is not connected to a server, training dummies are not real players, and there is no global matchmaking, account system, persistent progression, PvP networking, anti-cheat, or Android APK yet. Those require a multiplayer backend, server-authoritative game logic, testing and deployment.

## Roadmap

1. Improve the 3D character, animation, combat feedback and map collision.
2. Build secure account and progression persistence.
3. Add authoritative multiplayer sessions, matchmaking, player synchronization and PvP.
4. Add monster AI, multiple balanced maps and party/lobby flow.
5. Expand the safe custom-rule system with server-side validation, cooldowns and balance limits.
6. Test on Android devices and package for distribution.


## Latest gameplay improvements

- Added jump control and keyboard Space support.
- Added basic collision checks so the player cannot walk through building blocks.
- Improved melee range and hit feedback.
- Added local training targets that can be defeated for XP (not networked PvP players).
- Added distinct procedural layout variations for the three selected city maps.
- Expanded the first rule effects: Fire improves hit damage, Speed improves movement, Freeze temporarily stops monster movement, Gravity slows the monster, and Shadow is a prototype stealth effect.

These remain local prototype mechanics. They are not yet server-authoritative and do not create a global multiplayer session.


## Multiplayer milestone (transport prototype)

- Added `worker/index.js`: Cloudflare Durable Object room service, one room per selected city map.
- Added `wrangler.toml`: Durable Object binding and SQLite-backed class migration.
- Added a lobby field to enter a deployed Worker URL and connect over WebSocket.
- Added remote player avatar rendering and position/rotation/level/rule state synchronization.
- Added `MULTIPLAYER.md` with deployment and two-device testing instructions.

**Not live yet:** the Worker source is in GitHub but has not been deployed to a Cloudflare account. The lobby remains offline until a Worker URL is deployed and entered. This milestone synchronizes movement only; it does not yet implement accounts, persistent saves, server-authoritative monster AI, damage, PvP, anti-cheat, or matchmaking across separate map rooms.
