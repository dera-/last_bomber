"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Animation = require("../script/hero-animation");
test("movement cycles all four frames, faces travel direction, and stops in idle", () => {
  const a = new Animation(), frames = new Set();
  for (let i = 0; i < 20; i++) { a.update(0.05, -1, 0, false, false); frames.add(a.frame()); }
  assert.deepEqual([...frames].sort(), [0, 1, 2, 3]);
  assert.equal(a.facing, -1);
  a.update(0.05, 0, 0, false, false);
  assert.equal(a.frame(), 7);
});
test("placement plays once while moving and damage interrupts it", () => {
  const a = new Animation();
  a.update(0.03, 1, 0, true, false); assert.equal(a.frame(), 4);
  a.update(0.13, 1, 0, false, false); assert.equal(a.frame(), 5);
  a.update(0.12, 1, 0, false, false); assert.equal(a.frame(), 6);
  a.update(0.12, 1, 0, false, false); assert.equal(a.frame(), 7);
  a.update(0.12, 1, 0, false, false); assert.equal(a.action, "run");
  a.update(0.03, 0, 0, true, true); assert.equal(a.frame(), 8);
  a.update(0.16, 0, 0, true, false); assert.equal(a.frame(), 9);
  a.update(0.15, 0, 0, false, false); assert.equal(a.frame(), 10);
  a.update(0.15, 0, 0, false, false); assert.equal(a.frame(), 11);
  a.update(0.15, 0, 0, false, false); assert.equal(a.action, "idle");
});
