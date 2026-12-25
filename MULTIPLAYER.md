# RuleVerse Multiplayer Server

This Worker uses Cloudflare Durable Objects to create one live room per map and synchronize player positions over WebSockets.

## Deploy (after connecting a Cloudflare account)

1. Install Wrangler in a local development environment.
2. Run `npx wrangler deploy` from the repository root.
3. Copy the deployed Worker URL, for example `https://ruleverse-multiplayer.<your-subdomain>.workers.dev`.
4. In the RuleVerse lobby, paste that URL into the Multiplayer Server field and tap Connect.
5. Use the same map on two devices to see both connected characters.

## Endpoints

- `GET /health` — service health.
- `GET /room?map=Ashfall%20City` with WebSocket upgrade — joins that map's room.

## Security and release status

This is an early real-time transport prototype. It validates message shape/ranges and limits update frequency, but it does not authenticate accounts, persist player progress, or authoritatively validate movement/combat. Do not expose it as a production competitive game until authentication, server-side simulation, abuse controls, observability and load testing are implemented.


## Deployed test server

The first test Worker has been deployed and its workers.dev endpoint enabled:

`https://ruleverse-multiplayer.nexora-digital-hq-2026.workers.dev`

The game lobby now pre-fills this endpoint. Open RuleVerse on two devices, choose the same city, enter the lobby, and tap **CONNECT TO GLOBAL LOBBY** on both. Then enter the match to see remote character movement.

This is a small test server, not a production-ready global game service. Use it for controlled testing only; authentication, server-authoritative gameplay, abuse protection and load testing are still required.


## PvP prototype update

The room server now accepts `attack` messages and validates the target server-side:
- Attacker and target must be in the same city room.
- Target must be within 4.2 world units.
- Server enforces a 600 ms attack cooldown.
- Base damage is 20; Fire-rule damage is 30.
- A defeated player is respawned by the room service, and the attacker receives a local prototype XP reward.

This is an early test mechanic, not production anti-cheat. Movement is still client-reported, so speed/teleport exploits are possible until movement validation and authoritative simulation are added.

### Two-device test

1. Open the game client on two devices from the repository's `index.html` (the game client is not yet published as a public game URL).
2. Select the same city on both devices and enter the lobby.
3. Connect to the prefilled Multiplayer Server URL on both devices.
4. Start the match on both devices. Move close to the other player's avatar and use Attack.
5. Watch for the hit message and health reduction. If the other player is not visible, verify both devices chose the same city and reconnected after entering the lobby.
