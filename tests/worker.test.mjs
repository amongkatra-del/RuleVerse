import test from "node:test";
import assert from "node:assert/strict";
import { GameRoom } from "../worker/index.js";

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
