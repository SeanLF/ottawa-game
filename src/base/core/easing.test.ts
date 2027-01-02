import assert from "node:assert/strict";
import { test } from "node:test";
import { eased, share, smooth } from "./easing.ts";

const oldSmooth = (t: number): number => t * t * (3 - 2 * t);
const oldEased = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const oldShare = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

test("curve helpers match the old expressions bit for bit", () => {
  let seed = 1;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 200;
  };
  const edges = [0, -0, 0.5, 1, -1, 2, 1e-12, -1e-12, 1e6, -1e6, Infinity, -Infinity, NaN];
  for (const t of [...edges, ...Array.from({ length: 5000 }, next)]) {
    assert.ok(Object.is(smooth(t), oldSmooth(t)), `smooth ${t}`);
    assert.ok(Object.is(eased(t), oldEased(t)), `eased ${t}`);
  }
  for (let k = 0; k < 5000; k += 1) {
    const rate = k < edges.length ? edges[k] : next();
    const dt = k < edges.length ? edges[edges.length - 1 - k] : next();
    assert.ok(Object.is(share(rate, dt), oldShare(rate, dt)), `share ${rate} ${dt}`);
  }
});
