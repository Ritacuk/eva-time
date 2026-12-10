import test from "node:test";
import assert from "node:assert/strict";
import { driftAt, boundOffset } from "../app/care.js";
test("native circular reference: radius 24, period 5 minutes, 10-second samples", () => {
  assert.deepEqual(driftAt(0, {}), { x: 24, y: 0 });
  const p = driftAt(75000, {});
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 24) < 1e-10);
  assert.deepEqual(driftAt(1, {}), driftAt(9999, {}));
  const a = driftAt(300000, {});
  assert.ok(Math.abs(a.x - 24) < 1e-10);
});
test("ReteClock path covers 144 unique minute steps with three radial cycles", () => {
  const values = new Set();
  for (let n = 0; n < 144; n++) {
    const p = driftAt(n * 60000, { mode: "disc", range: 96 });
    assert.ok(Math.hypot(p.x, p.y) <= 96.00001);
    assert.ok(Math.hypot(p.x, p.y) >= 96 * 0.4 - 0.0001);
    values.add(`${p.x.toFixed(5)},${p.y.toFixed(5)}`);
  }
  assert.equal(values.size, 144);
  assert.deepEqual(
    driftAt(0, { mode: "disc" }),
    driftAt(144 * 60000, { mode: "disc" }),
  );
});
test("boundary clamps overlay without changing base position", () => {
  const rect = { left: 10, top: 15, right: 110, bottom: 65 },
    bounds = { left: 10, top: 10, right: 150, bottom: 100 };
  const before = structuredClone(rect);
  assert.deepEqual(boundOffset({ x: -24, y: -24 }, rect, bounds), {
    x: 0,
    y: -5,
  });
  assert.deepEqual(boundOffset({ x: 90, y: 90 }, rect, bounds), {
    x: 40,
    y: 35,
  });
  assert.deepEqual(rect, before);
});
