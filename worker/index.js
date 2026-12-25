/**
 * RuleVerse real-time room server (Cloudflare Durable Objects).
 * Demo transport: WebSocket state sync only. Add account authentication and
 * server-authoritative combat before public competitive release.
 */
export class GameRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.clients = new Map();
    this.lastMessage = new WeakMap();
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({ ok: true, room: this.state.id.toString(), players: this.clients.size });
    }
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("RuleVerse room. Connect with WebSocket.", { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const id = crypto.randomUUID();
    server.accept();
    this.clients.set(id, { socket: server, player: null });
    server.send(JSON.stringify({ type: "welcome", id, players: this.snapshot() }));
    this.broadcast({ type: "presence", players: this.snapshot() }, id);

    server.addEventListener("message", event => {
      if (typeof event.data !== "string" || event.data.length > 2048) return;
      const now = Date.now();
      const previous = this.lastMessage.get(server) || 0;
      if (now - previous < 65) return;
      this.lastMessage.set(server, now);
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      const entry = this.clients.get(id);
      if (!entry) return;
      if (msg.type === "join") {
        const name = String(msg.name || "Survivor").replace(/[^a-zA-Z0-9 _-]/g, "").trim().slice(0, 16) || "Survivor";
        const map = ["Ashfall City", "Neon Ruins", "Frost District"].includes(msg.map) ? msg.map : "Ashfall City";
        entry.player = { id, name, map, x: 0, y: 0, z: 0, rotation: 0, level: 1, rule: "", hp: 100, lastAttack: 0 };
        this.broadcast({ type: "presence", players: this.snapshot() });
        return;
      }
      if (msg.type === "state" && entry.player) {
        const p = entry.player;
        p.x = this.number(msg.x, p.x, -80, 80);
        p.y = this.number(msg.y, p.y, 0, 8);
        p.z = this.number(msg.z, p.z, -80, 80);
        p.rotation = this.number(msg.rotation, p.rotation, -Math.PI * 4, Math.PI * 4);
        p.level = Math.floor(this.number(msg.level, p.level, 1, 999));
        p.rule = ["", "fire", "speed", "gravity", "freeze", "shadow"].includes(msg.rule) ? msg.rule : "";
        this.broadcast({ type: "state", player: p }, id);
      }
      if (msg.type === "attack" && entry.player) {
        const attacker = entry.player;
        if (now - (attacker.lastAttack || 0) < 600) return;
        attacker.lastAttack = now;
        const targetId = String(msg.targetId || "");
        const targetEntry = this.clients.get(targetId);
        const target = targetEntry && targetEntry.player;
        if (!target || target.map !== attacker.map || target.hp <= 0) return;
        const dx = attacker.x - target.x;
        const dz = attacker.z - target.z;
        if (dx * dx + dz * dz > 4.2 * 4.2) return;
        const damage = attacker.rule === "fire" ? 30 : 20;
        target.hp = Math.max(0, target.hp - damage);
        this.broadcast({ type: "pvp_hit", attackerId: id, targetId, damage, hp: target.hp, targetName: target.name });
        if (target.hp === 0) {
          attacker.level = Math.min(999, attacker.level + 1);
          target.hp = 100;
          target.x = 0; target.y = 0; target.z = 0;
          this.broadcast({ type: "pvp_respawn", player: target, winnerId: id });
        }
      }
      if (msg.type === "leave") server.close(1000, "left room");
    });

    const cleanup = () => {
      this.clients.delete(id);
      this.broadcast({ type: "presence", players: this.snapshot() });
    };
    server.addEventListener("close", cleanup);
    server.addEventListener("error", cleanup);
    return new Response(null, { status: 101, webSocket: client });
  }

  number(value, fallback, min, max) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }
  snapshot() {
    return [...this.clients.values()].filter(v => v.player).map(v => v.player);
  }
  broadcast(data, except) {
    const payload = JSON.stringify(data);
    for (const [id, entry] of this.clients) {
      if (id === except) continue;
      try { entry.socket.send(payload); } catch { this.clients.delete(id); }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return Response.json({ ok: true, service: "RuleVerse multiplayer", protocol: "websocket" });
    if (url.pathname !== "/room") return new Response("RuleVerse multiplayer API. Use /room?map=Ashfall%20City", { status: 200 });
    const map = ["Ashfall City", "Neon Ruins", "Frost District"].includes(url.searchParams.get("map")) ? url.searchParams.get("map") : "Ashfall City";
    const id = env.GAME_ROOMS.idFromName(map);
    return env.GAME_ROOMS.get(id).fetch(request);
  }
};
