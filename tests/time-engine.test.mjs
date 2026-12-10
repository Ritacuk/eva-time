import test from "node:test";
import assert from "node:assert/strict";
import { TimeEngine } from "../app/core/time-engine.js";
function fixture(saved = null) {
  let t = 100000;
  const engine = new TimeEngine(saved, {
    now: () => t,
    setTimer: () => 1,
    clearTimer: () => {},
    persist: () => {},
  });
  return {
    engine,
    step(ms) {
      t += ms;
      engine.advance();
    },
  };
}
test("pure countdown keeps original scramble/hold, pause, clock freeze and deadline semantics", () => {
  const { engine: e, step } = fixture();
  e.power();
  e.internal();
  assert.equal(e.snapshot().phase, "scramble");
  step(400);
  assert.equal(e.snapshot().phase, "hold");
  step(700);
  assert.equal(e.snapshot().phase, "running");
  assert.equal(e.snapshot().remainingMs, 300000);
  step(3211);
  assert.equal(e.snapshot().remainingMs, 296789);
  e.setView(1);
  const paused = e.snapshot().remainingMs;
  step(10000);
  assert.equal(e.snapshot().remainingMs, paused);
  e.setView(0);
  step(1000);
  assert.equal(e.snapshot().remainingMs, paused - 1000);
  e.destroy();
});
test("changing next duration does not shorten active run, zero survives restore", () => {
  const { engine: e, step } = fixture();
  e.restart();
  step(1200);
  e.setDuration(1000);
  assert.ok(e.snapshot().remainingMs > 290000);
  e.restart();
  step(2300);
  assert.equal(e.snapshot().zero, true);
  e.setDuration(300000);
  assert.equal(e.snapshot().remainingMs, 0);
  const { engine: restored } = fixture(e.snapshot());
  assert.equal(restored.snapshot().zero, true);
  assert.equal(restored.snapshot().isDanger, true);
  e.destroy();
  restored.destroy();
});
test("snapshot calculations do not mutate DOM or start an independent decrement loop", () => {
  const { engine: e, step } = fixture();
  e.restart();
  const end = e.snapshot().endTime;
  for (let n = 0; n < 1000; n++) e.snapshot();
  assert.equal(e.snapshot().endTime, end);
  e.togglePause();
  const frozen = e.snapshot();
  const { engine: again, step: advance } = fixture(frozen);
  advance(10000);
  assert.equal(again.snapshot().remainingMs, frozen.remainingMs);
  assert.equal(again.snapshot().isFrozen, true);
  again.togglePause();
  assert.equal(again.snapshot().viewMode, 0);
  e.destroy();
  again.destroy();
});
