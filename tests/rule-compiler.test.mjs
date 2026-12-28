import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const compiler = require("../rule-compiler.cjs");

test("compiles Hindi rule text into a safe self-targeted power", () => {
  const result = compiler.compile("मुझे तेज गति दो");
  assert.equal(result.ok, true);
  assert.equal(result.spec.effect, "speed");
  assert.equal(result.spec.target, "SELF");
  assert.equal(result.spec.trigger, "MANUAL");
  assert.equal(result.spec.durationMs, 8000);
});

test("compiles freeze instructions with bounded duration and range", () => {
  const result = compiler.compile("freeze the nearest monster for 12 seconds within 20 metres");
  assert.equal(result.ok, true);
  assert.equal(result.spec.effect, "freeze");
  assert.equal(result.spec.target, "NEAREST_MONSTER");
  assert.equal(result.spec.durationMs, 8000);
  assert.equal(result.spec.rangeM, 9);
});

test("parses a requested shorter gravity duration and caps range", () => {
  const result = compiler.compile("pull enemy for 4 seconds within 20 metres");
  assert.equal(result.ok, true);
  assert.equal(result.spec.effect, "gravity");
  assert.equal(result.spec.durationMs, 4000);
  assert.equal(result.spec.rangeM, 14);
});

test("rejects ambiguous multi-effect instructions", () => {
  const result = compiler.compile("fire and heal me");
  assert.equal(result.ok, false);
  assert.equal(result.code, "AMBIGUOUS_EFFECT");
});

test("rejects unsupported player and world targets", () => {
  assert.equal(compiler.compile("shield all players").code, "UNSUPPORTED_TARGET");
  assert.equal(compiler.compile("speed up the whole world").code, "UNSUPPORTED_TARGET");
});

test("rejects automatic triggers that are not implemented", () => {
  const result = compiler.compile("speed me up when I get hit");
  assert.equal(result.ok, false);
  assert.equal(result.code, "UNSUPPORTED_TRIGGER");
});

test("rejects a target mismatch instead of pretending the effect works", () => {
  const result = compiler.compile("freeze me");
  assert.equal(result.ok, false);
  assert.equal(result.code, "TARGET_MISMATCH");
});

test("allows fire as a caster attack modifier against monsters", () => {
  const result = compiler.compile("burn the monster");
  assert.equal(result.ok, true);
  assert.equal(result.spec.effect, "fire");
  assert.equal(result.spec.target, "CASTER_ATTACK");
});

test("rejects empty or overlong rules", () => {
  assert.equal(compiler.compile("").code, "EMPTY");
  assert.equal(compiler.compile("x".repeat(161)).code, "TOO_LONG");
});


test("healing is compiled as an instant effect, not a timed buff", () => {
  const result = compiler.compile("heal me");
  assert.equal(result.ok, true);
  assert.equal(result.spec.effect, "heal");
  assert.equal(result.spec.instant, true);
  assert.equal(result.spec.durationMs, 1000);
  assert.match(result.summary, /immediately|instant/i);
  const timedHeal = compiler.compile("heal me for 5 seconds");
  assert.equal(timedHeal.ok, false);
  assert.equal(timedHeal.code, "INSTANT_EFFECT");
});
