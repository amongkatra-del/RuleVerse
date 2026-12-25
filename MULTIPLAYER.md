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
