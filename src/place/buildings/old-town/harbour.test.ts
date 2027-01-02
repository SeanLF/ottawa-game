import assert from "node:assert/strict";
import { test } from "node:test";
import table from "./canal-basin.json" with { type: "json" };
import { docked, holds, QUAY, sides, toRing, wharfAt, yardAt } from "./canal-dock.ts";
import {
  barrelsAt,
  cartsAt,
  cranesAt,
  decks,
  HULLS,
  hands,
  heapsOfCoal,
  moored,
  sheds,
  solids,
  stacksOfWood,
} from "./harbour.ts";
import { on as onPlot, wallsOf } from "./house-types.ts";
import { laidOut, settled } from "./old-lots.ts";
import { netOf } from "./street-net.ts";

type Spot = readonly number[];
const inside = (ring: readonly Spot[], x: number, y: number): boolean =>
  ring.reduce((odd, b, k) => {
    const a = ring[(k + ring.length - 1) % ring.length];
    return a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd;
  }, false);
const edge = (ring: readonly Spot[]): Spot[] =>
  ring.flatMap(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length];
    return [0, 0.25, 0.5, 0.75].map((t) => [ax + (bx - ax) * t, ay + (by - ay) * t]);
  });
const meet = (a: readonly Spot[], b: readonly Spot[]): boolean =>
  edge(a).some(([x, y]) => inside(b, x, y)) || edge(b).some(([x, y]) => inside(a, x, y));
const hull = ({ x, y, face, kind }: (typeof moored)[number]): Spot[] => {
  const { long, wide } = HULLS[kind],
    c = Math.cos(face),
    s = Math.sin(face);
  return [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([u, v]) => [x + (c * u * long) / 2 - (s * v * wide) / 2, y + (s * u * long) / 2 + (c * v * wide) / 2]);
};
const plots = sheds.map((p) => wallsOf(p).map(([a]) => a)),
  piers = table.piers.map(({ side, at: mid, long, wide }) =>
    [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ].map(([s, l]) => sides[side].at(mid + (s * wide) / 2, l * long)),
  );

test("every boat lies in the water of the basin, beside the wharf and clear of the piers and of each other", () => {
  const hulls = moored.map(hull);
  hulls.forEach((h, k) => {
    assert.ok(
      edge(h).every(([x, y]) => holds(x, y)),
      `boat ${k} is ashore`,
    );
    assert.ok(Math.min(...edge(h).map(([x, y]) => toRing(x, y))) < 1.4, `boat ${k} is adrift`);
    for (const other of [...piers, ...hulls.filter((o) => o !== h)])
      assert.ok(!meet(h, other), `boat ${k} is in a pier or a boat`);
  });
});
test("goods, sheds, cranes and carts stand on the wharf or its yard, no two in one place", () => {
  const afloat = moored.map(hull),
    ashore = [...solids.filter((r) => !afloat.some((h) => meet(h, r))), ...plots];
  assert.ok(ashore.length > 50);
  ashore.forEach((r, k) => {
    for (const [x, y] of r)
      assert.ok(wharfAt(x, y) && yardAt(x, y) > 0 && !holds(x, y), `${k} at ${x.toFixed(1)},${y.toFixed(1)}`);
    ashore.slice(k + 1).forEach((o, q) => assert.ok(!meet(r, o), `${k} and ${k + 1 + q} at ${r[0].map(Math.round)}`));
  });
  for (const { z } of [...heapsOfCoal.slice(0, 4), ...stacksOfWood.slice(0, 10), ...barrelsAt, ...cranesAt, ...cartsAt])
    assert.ok(Math.abs(z - QUAY) < 0.1);
});
test("a man at work walks round what lies there", () => {
  for (const { x, y, face, long, act } of hands)
    for (let s = 0; s <= long; s += 0.5) {
      const p = [x + Math.cos(face) * s, y + Math.sin(face) * s] as const;
      assert.ok(
        !solids.some((r) => inside(r, ...p)) && !sheds.some((h) => onPlot(h, ...p)),
        `${act} at ${p.map((v) => v.toFixed(1))}`,
      );
      assert.ok(
        !holds(...p) || piers.some((r) => inside(r, ...p)) || toRing(...p) < 0.5,
        `${act} in the water at ${p}`,
      );
    }
});
test("over the plank he comes aboard every boat without a step above 0.45 m", () => {
  const ground = docked(() => 66);
  for (const b of moored) {
    const { plank, wide, deck } = HULLS[b.kind],
      c = Math.cos(b.face),
      s = Math.sin(b.face),
      at = (v: number): [number, number] => [b.x + c * plank - s * v, b.y + s * plank + c * v];
    let last = QUAY;
    for (let v = -wide / 2 - 2.4; v < 0; v += 0.1) {
      const p = at(v),
        z = Math.max(
          holds(...p) && toRing(...p) > 0.5 ? -99 : Math.max(QUAY, ground(...p)!),
          ...decks.filter(({ rings: [r] }) => inside(r, ...p)).map(({ grid }) => grid.z[0]),
        );
      assert.ok(Math.abs(z - last) < 0.45, `${b.kind} ${last} to ${z} at ${v}`);
      last = z;
    }
    assert.ok(Math.abs(last - b.z - deck) < 0.01);
    assert.ok(!solids.some((r) => inside(r, ...at(-wide / 2 + 0.6))), `the way aboard the ${b.kind} is shut`);
  }
});
test("no house of the town stands in a yard of the basin", () => {
  const lots = laidOut(netOf([])),
    ground = { kept: () => false, wet: holds, trunks: [] };
  for (let j = 1; j < 4; j += 1)
    for (let i = 2; i < 5; i += 1)
      for (const lot of lots(i, j))
        for (const h of settled(lot, ground))
          for (const [[x, y]] of wallsOf(h)) assert.ok(yardAt(x, y) < 0, `${h.use} at ${x.toFixed(0)},${y.toFixed(0)}`);
});
