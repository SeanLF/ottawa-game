import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "./angle-wrap.ts";

const old = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

test("wrapped angles match the old expression bit for bit", () => {
  let seed = 1;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 4000;
  };
  const edges = [
    0,
    -0,
    Math.PI,
    -Math.PI,
    Math.PI * 2,
    -Math.PI * 2,
    Math.PI / 2,
    -Math.PI / 2,
    (Math.PI * 3) / 2,
    -(Math.PI * 3) / 2,
    1e-12,
    -1e-12,
    1e6,
    -1e6,
    Infinity,
    -Infinity,
    NaN,
  ];
  for (const a of [...edges, ...Array.from({ length: 5000 }, next)])
    assert.ok(Object.is(wrap(a), old(a)), `${a}: ${wrap(a)} vs ${old(a)}`);
});
