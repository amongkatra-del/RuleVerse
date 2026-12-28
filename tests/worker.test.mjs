import test from "node:test";
import assert from "node:assert/strict";
import app, { GameRoom, RuleAiRateLimiter, validateAiRuleCandidate } from "../worker/index.js";

function makeRoom() {
  const values = new Map();
  const storage = {
    async get(key) { return values.get(key); },
    async put(key, value) {
      if (typeof key === "object" && key !== null) {
        for (const [entryKey, entryValue] of Object.entries(key)) values.set(entryKey, entryValue);
      } else values.set(key, value);
    },
    async setAlarm() {},
    async deleteAlarm() {}
  };
  const state = { id: { toString: () => "test-room" }, storage };
  return new GameRoom(state, {});
}

test("public multiplayer snapshots never expose private profile identifiers", () => {
  const room = makeRoom();
  room.clients.set("socket-1", {
    socket: {},
    player: {
      id: "socket-1", playerKey: "private-device-save-key",
      name: "Hero", map: "Ashfall City",
      x: 2, y: 0, z: 5, rotation: 0.5, level: 4,
      rule: "shadow", hp: 100, lastStateAt: Date.now()
    }
  });

  const [snapshot] = room.snapshot();
  assert.deepEqual(snapshot, {
    id: "socket-1", name: "Hero", map: "Ashfall City",
    x: 2, y: 0, z: 5, rotation: 0.5, level: 4,
    rule: "shadow", hp: 100
  });
  assert.equal(Object.hasOwn(snapshot, "playerKey"), false);
  assert.equal(Object.hasOwn(snapshot, "lastStateAt"), false);
});

test("server numeric validation clamps coordinates and rejects NaN fallbacks", () => {
  const room = makeRoom();
  assert.equal(room.number(500, 4, -78, 78), 78);
  assert.equal(room.number(-500, 4, -78, 78), -78);
  assert.equal(room.number("not-a-number", 4, -78, 78), 4);
});

test("monster roster has distinct archetypes and bounded stats", () => {
  const room = makeRoom();
  const stalker = room.createMonster(0, -12);
  assert.equal(stalker.type, "STALKER");
  assert.ok(stalker.hp > 0 && stalker.maxHp === stalker.hp);
  room.monsterKills = 1;
  const sprinter = room.createMonster(1, -12);
  assert.equal(sprinter.type, "SPRINTER");
  room.monsterKills = 2;
  const brute = room.createMonster(1, -12);
  assert.equal(brute.type, "BRUTE");
});


test("an active shield blocks server-side monster damage", () => {
  const room = makeRoom();
  const events = [];
  const now = Date.now();
  const player = {
    id: "socket-shield",
    playerKey: "private-device-save-key",
    name: "Guardian",
    map: "Ashfall City",
    x: 0, y: 0, z: 1, rotation: 0,
    level: 1, rule: "shield", hp: 100,
    shieldUntil: now + 8000,
    lastStateAt: now,
    lastAttack: 0
  };
  room.clients.set(player.id, {
    player,
    socket: { send(payload) { events.push(JSON.parse(payload)); } }
  });
  room.monster = {
    x: 0, z: 0, type: "STALKER", name: "Stalker",
    hp: 180, maxHp: 180, speed: 1.2, damage: 12, reward: 60
  };
  room.lastMonsterTick = now - 100;
  room.lastMonsterAttack = now - 5000;

  room.updateMonster(now);
  assert.ok(room.pendingMonsterAttack, "monster should begin a contact attack");

  room.pendingMonsterAttack.resolveAt = now;
  room.updateMonster(now + 1);

  assert.equal(player.hp, 100, "shielded player health must remain unchanged");
  assert.ok(events.some(event => event.type === "monster_attack_blocked" && event.targetId === player.id));
});


test("server-owned freeze rule respects the compiled range instead of a client-wide effect", () => {
  const room = makeRoom();
  const now = Date.now();
  const player = {
    id: "socket-freeze",
    name: "Controller",
    map: "Ashfall City",
    x: 0, y: 0, z: 5, rotation: 0,
    level: 1, rule: "freeze", hp: 100,
    ruleExpiresAt: now + 8000,
    ruleRangeM: 3,
    shieldUntil: 0
  };
  room.clients.set(player.id, { player, socket: { send() {} } });
  room.monster = { x: 0, z: 0, type: "STALKER", name: "Stalker", hp: 180, maxHp: 180, speed: 1.2, damage: 12, reward: 60 };
  room.lastMonsterTick = now;

  room.updateMonster(now + 50);
  assert.notEqual(room.monster.effect, "freeze", "monster outside the 3 metre rule range must not freeze");

  player.ruleRangeM = 6;
  room.updateMonster(now + 100);
  assert.equal(room.monster.effect, "freeze", "the same monster should freeze once inside the configured range");
});


test("server movement clamp prevents client teleporting and applies the speed rule", () => {
  const room = makeRoom();
  const normal = { x: 0, z: 0, rule: "" };
  const base = room.clampMovement(normal, 78, 0, 0.1, false, 1);
  assert.ok(base.x <= 0.681);
  assert.equal(base.z, 0);
  assert.ok(Math.abs(base.maxStep - 0.68) < 0.001);

  const fast = { x: 0, z: 0, rule: "speed" };
  const speed = room.clampMovement(fast, 78, 0, 0.1, false, 1);
  assert.ok(Math.abs(speed.maxStep - 1.06) < 0.001);
  assert.ok(speed.x > base.x);

  const dodge = room.clampMovement(normal, 78, 0, 0.1, true, 1);
  assert.ok(Math.abs(dodge.maxStep - 2.032) < 0.001);
  assert.ok(dodge.x > speed.x);
});

test("server rule parameter validation caps effect duration and target range", () => {
  const room = makeRoom();
  assert.deepEqual(room.ruleParameters("freeze", 60000, 1000), {
    durationMs: 8000, rangeM: 9, instant: false
  });
  assert.deepEqual(room.ruleParameters("gravity", 2500, 4), {
    durationMs: 2500, rangeM: 4, instant: false
  });
  assert.deepEqual(room.ruleParameters("heal", 8000, 14), {
    durationMs: 1000, rangeM: 0, instant: true
  });
  assert.deepEqual(room.ruleParameters("fire", 12000, 99), {
    durationMs: 8000, rangeM: 0, instant: false
  });
  assert.equal(room.ruleParameters("teleport", 8000, 100), null);
});


test("multiplayer city rooms enforce the five-connection party limit", () => {
  const room = makeRoom();
  assert.equal(room.maxRoomClients, 5);
  for (let i = 0; i < 4; i++) room.clients.set("socket-" + i, { player: null, socket: {} });
  assert.equal(room.canAcceptConnection(), true);
  room.clients.set("socket-4", { player: null, socket: {} });
  assert.equal(room.canAcceptConnection(), false);
});


test("AI compiler candidate is accepted only within the effect allow-list and fixed target mapping", () => {
  const validFreeze = validateAiRuleCandidate({
    supported: true, effect: "freeze", target: "NEAREST_MONSTER",
    trigger: "MANUAL", durationSeconds: 30, rangeM: 100, instant: false
  });
  assert.equal(validFreeze.ok, true);
  assert.equal(validFreeze.spec.durationMs, 8000);
  assert.equal(validFreeze.spec.rangeM, 9);

  assert.equal(validateAiRuleCandidate({
    supported: true, effect: "teleport", target: "SELF",
    trigger: "MANUAL", durationSeconds: 8, rangeM: 0, instant: false
  }).code, "UNSUPPORTED_EFFECT");

  assert.equal(validateAiRuleCandidate({
    supported: true, effect: "freeze", target: "SELF",
    trigger: "MANUAL", durationSeconds: 8, rangeM: 9, instant: false
  }).code, "TARGET_MISMATCH");

  assert.equal(validateAiRuleCandidate({
    supported: true, effect: "speed", target: "SELF",
    trigger: "WHEN_HIT", durationSeconds: 8, rangeM: 0, instant: false
  }).code, "UNSUPPORTED_TRIGGER");
});

test("AI compiler candidate treats Heal as instant and refuses timed Heal", () => {
  const heal = validateAiRuleCandidate({
    supported: true, effect: "heal", target: "SELF",
    trigger: "MANUAL", durationSeconds: 8, rangeM: 0, instant: true
  });
  assert.equal(heal.ok, true);
  assert.equal(heal.spec.instant, true);
  assert.equal(heal.spec.durationMs, 1000);
  assert.equal(validateAiRuleCandidate({
    supported: true, effect: "heal", target: "SELF",
    trigger: "MANUAL", durationSeconds: 8, rangeM: 0, instant: false
  }).code, "INVALID_INSTANT_EFFECT");
});

test("AI rate limiter permits five calls per minute and blocks the sixth", async () => {
  const room = makeRoom();
  const limiter = new RuleAiRateLimiter(room.state);
  for (let i = 0; i < 5; i++) {
    const response = await limiter.fetch(new Request("https://limit.internal/check", { method: "POST" }));
    assert.equal(response.status, 200);
  }
  const blocked = await limiter.fetch(new Request("https://limit.internal/check", { method: "POST" }));
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("Retry-After")) > 0);
});

test("AI compile endpoint remains disabled by default and restricts browser origins", async () => {
  const disabled = await app.fetch(new Request("https://worker.example/compile-rule", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": "https://amongkatra-del.github.io" },
    body: JSON.stringify({ instruction: "मुझे तेज कर दो" })
  }), {
    RULE_AI_ENABLED: "false",
    RULEVERSE_APP_ORIGIN: "https://amongkatra-del.github.io"
  });
  assert.equal(disabled.status, 503);
  assert.equal((await disabled.json()).code, "AI_DISABLED");
  assert.equal(disabled.headers.get("Access-Control-Allow-Origin"), "https://amongkatra-del.github.io");

  const rejected = await app.fetch(new Request("https://worker.example/compile-rule", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": "https://evil.example" },
    body: JSON.stringify({ instruction: "speed" })
  }), { RULE_AI_ENABLED: "true" });
  assert.equal(rejected.status, 403);
});
