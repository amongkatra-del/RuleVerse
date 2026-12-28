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


## Shared monster AI and PvE test

The Cloudflare Durable Object now owns one shared monster per city room:
- All connected players in the same city receive the same monster position and health.
- On player movement updates, the server advances the monster toward the nearest living player.
- The server applies monster contact damage and sends health/respawn events.
- Player attacks against the monster are range-checked and damage shared server-side monster health.
- Defeating the shared monster awards the attacker 60 prototype XP and respawns the monster at a new position.
- The HUD shows the synchronized monster health while connected.

### Test with two phones

1. Open the game on two phones, choose the same city, and connect both to the Cloudflare Worker.
2. Start a match on both phones. Move one player around; the monster should follow the nearest player in that shared room on both screens.
3. Let the monster reach a player; that player's HP should decrease on their screen.
4. Stand close to the monster and press Attack. Both phones should show its health changing.
5. Defeat it together; the attacker should receive the prototype XP reward and the monster should respawn.

This is an early shared PvE milestone. Monster simulation advances when player state messages arrive; it is not yet an independent alarm-driven simulation. Player positions are still client-reported, but the room server clamps movement by elapsed time, validates dodge and rule cooldowns, and checks attack range. It is not a complete authoritative physics simulation. Production authentication, account recovery, robust anti-cheat, pathfinding around buildings, durable match/monster persistence and load testing are still needed.


## Shared match countdown

Each city room now has one server-controlled match start:
- Any connected player can request `start_match`; the first request starts a five-second countdown for everyone in that city.
- The Durable Object alarm broadcasts the remaining seconds and then a single `match_start` event to all connected players.
- Countdown state is stored in Durable Object storage so it survives a room instance restart.
- Players joining while the countdown is running receive the current countdown; players joining after the match starts are moved into the active match.
- The client waits for the server's start event instead of independently starting its own online countdown. Offline play still enters directly.

### Test with two phones

1. Open the same game version on two phones and connect both to the same Worker URL and same city.
2. Keep both phones on the lobby screen.
3. Tap **ENTER MATCH** on only one phone.
4. Confirm both phones show the same countdown and enter the city together.
5. Repeat with the second phone joining during a countdown and after a match has started.

This synchronizes the start event only; it is not yet a full ready-check, matchmaking queue, party system, or round reset.


## Lobby return and basic defensive rules (feature branch)

The reliability pass adds a return-to-lobby message that resets the player position, HP and active rule on the room server. This allows a connected player to re-enter an already-running room without their local spawn drifting away from the server state.

The shared allow-list now includes **Shield** and **Heal**:
- Shield temporarily blocks server-validated monster and PvP damage.
- Heal restores up to 35 HP once when the rule is activated.

These are prototype effects with server-side checks; they do not replace production account security or authoritative simulation.


## Structured custom-rule compiler (feature branch)

The browser loads `rule-compiler.cjs` before the game and compiles supported Hindi/English phrases into a versioned rule specification. The parser only accepts the seven allow-listed effects and only the implemented target types: the caster, the caster's attacks, or the nearest monster. It rejects ambiguous powers, unsupported player/world targets and automatic "when/if" conditions instead of pretending they work.

Each city room accepts up to five WebSocket connections and returns HTTP 503 with a Retry-After hint when full. The server also clamps client movement by elapsed server time, speed limits and dodge cooldowns. The room server applies its own duration and range clamps (maximum eight seconds; Freeze up to nine metres; Gravity up to fourteen metres). A client cannot request a longer duration or range. This is deterministic local parsing, not an AI model. A real AI-backed rule service still needs an authenticated backend, model/provider credentials, moderation, a compiler/schema validation layer and production security testing.


## Manually deploy the feature-branch Worker

The repository includes `.github/workflows/deploy-worker.yml`. It is manual-only; Git commits and passing tests do not deploy the Worker automatically.

Before running it, add these two repository Actions secrets in GitHub:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token permitted to deploy Workers and Durable Object changes for this account.
- `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account ID that owns the Worker.

Then open the repository's **Actions** tab, select **Deploy NIYAM Multiplayer Worker**, choose the intended branch (currently `niyam-polish-fixes`) and run the workflow. Verify the deployed Worker with `GET /health` and test two devices on the same map.

Do not paste API tokens into chat or commit them to the repository. This workflow deploys only the multiplayer Worker; it does not publish the browser game client or create an Android APK. If the secrets are not configured, the workflow intentionally stops before deployment.


## Publish the browser/PWA client with GitHub Pages

The repository includes `.github/workflows/pages.yml`. It builds the static game client and publishes it to GitHub Pages after changes reach `main` or `master` (or when manually dispatched).

Before the first publish, open **Repository → Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Then merge the tested feature PR into `main`. Open **Actions → Publish NIYAM Web App** and check the deployment result. The public site URL is shown in the deployment job summary.

This publishes only the browser game/PWA. It does not deploy the Cloudflare Worker or create an Android APK. Configure the Cloudflare secrets and run **Deploy NIYAM Multiplayer Worker** separately for the updated online server.


## Optional AI rule interpretation

The Worker exposes `POST /compile-rule` using the Cloudflare Workers AI binding and Gemma 4. The browser calls it only when the local deterministic parser does not understand the wording.

Safety controls: the model may select only one of the seven existing effects; the server validates the effect-to-target mapping, manual-only trigger, duration (1–8 seconds) and Freeze/Gravity range. Requests are limited to five per minute per IP and the route only permits the configured app origin plus local test origins. Player text is never executed as code.

**AI is disabled by default.** `wrangler.toml` sets `RULE_AI_ENABLED = "false"`. No inference calls start until the owner reviews Cloudflare Workers AI usage and explicitly changes the Worker variable to `true`. The game then uses the Workers AI binding at `env.AI`; when AI is disabled/unavailable, the local seven-effect parser continues to work.

Current Cloudflare references: [Workers AI binding guide](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/), [Gemma 4 model](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/), and [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).
