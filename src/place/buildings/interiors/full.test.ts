import assert from "node:assert/strict";
import { test } from "node:test";
import { serves } from "./court.ts";
import { fill, type Piece } from "./furnish.ts";
import { whole } from "./mall.ts";
import { on, type Plan, type Segment } from "./plan.ts";
import { dreamed } from "./solarpunk-plan.ts";
import { beside, panels } from "./wall-panels.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>;
const far = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};

test("no shop of the Rideau Centre is an empty box", { skip }, async () => {
  const plan = await ask<Plan>("/indoor"),
    pieces = (await Promise.all(["index", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat();
  for (const s of plan.stories)
    s.rooms.forEach((r, k) => {
      if (r.shut || r.area < 20 || !r.door) return;
      const puts = fill(r, s.floor, pieces, k + 1 + s.level * 400),
        front = r.glass.filter((w) => Math.hypot(w[2] - w[0], w[3] - w[1]) > 3);
      assert.ok(
        puts.length >= Math.max(3, r.area * 0.035),
        `${r.name || r.kind} on level ${s.level}: ${puts.length} things on ${Math.round(r.area)} m2`,
      );
      const till = pieces.some((p) => p.id === "till" && p.for.includes(r.group)),
        wide = r.area / Math.max(...r.solid.map((w) => Math.hypot(w[2] - w[0], w[3] - w[1])), 1);
      if (till && r.area > 60 && wide > 5)
        assert.ok(
          puts.some((p) => p.id === "till" || p.id === "counter_till"),
          `${r.name || r.kind} on level ${s.level}: nowhere to pay on ${Math.round(r.area)} m2`,
        );
      if (!serves(r) && r.area > 60 && wide > 5)
        assert.ok(
          puts.filter((p) => pieces.some((q) => q.id === p.id && q.against === "middle" && q.id !== "till")).length >=
            1,
          `${r.name || r.kind} on level ${s.level}: nothing in the middle of ${Math.round(r.area)} m2`,
        );
      if (front.length)
        assert.ok(
          puts.some((p) => front.some((w) => far(w, p.x, p.y) < 3)),
          `${r.name || r.kind} on level ${s.level}: nothing behind the window`,
        );
    });
});
test("no bare wall beside a hall is longer than 3 m", { skip }, async () => {
  const plan = await ask<Plan>("/indoor"),
    long: string[] = [];
  for (const s of plan.stories) {
    const list = panels(s, plan),
      gates = plan.doors.filter((d) => d.level === s.level),
      shut = s.rooms.filter((r) => r.shut),
      doors = shut.flatMap((r) => (r.door ? [r.door] : []));
    for (const w of [...s.walls, ...shut.flatMap((r) => r.front)])
      for (const side of [1, -1]) {
        const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
          ux = (w[2] - w[0]) / l,
          uy = (w[3] - w[1]) / l;
        let run = 0,
          most = 0;
        for (let d = 0; d <= l; d += 0.25) {
          const x = w[0] + ux * d,
            y = w[1] + uy * d,
            hall = [0.45, 1, 1.6].every((o) => on(s.plates, x - uy * side * o, y + ux * side * o)),
            taken =
              list.some((p) => p.out[0] * -uy * side + p.out[1] * ux * side > 0.9 && far(p.seg, x, y) < 0.3) ||
              doors.some((q) => far(q, x, y) < 0.9) ||
              gates.some((g) => Math.hypot(g.at[0] - x, g.at[1] - y) < g.half + 1.3);
          run = hall && !taken ? run + 0.25 : 0;
          most = Math.max(most, run);
        }
        if (most > 3)
          long.push(`level ${s.level}: ${most} m of ${l.toFixed(0)} m from ${w.slice(0, 2).map(Math.round)}`);
      }
    assert.ok(beside(s, list).every((p) => p.z === s.floor));
  }
  assert.deepEqual(long, []);
});
test("in both cities every room behind a front has goods, and at most one shop in twenty is closed", {
  skip,
}, async () => {
  const plan = whole(await ask<Plan>("/indoor")),
    pieces = (
      await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))
    ).flat(),
    kit = (await import("./places.json", { with: { type: "json" } })).default.kit as unknown as Piece[],
    thin: string[] = [];
  for (const [city, own] of [
    ["today", plan],
    ["solarpunk", dreamed(plan)],
  ] as const) {
    const named = own.stories.flatMap((s) => s.rooms.filter((r) => r.name)),
      closed = named.filter((r) => r.shut || !r.door);
    assert.deepEqual(
      named.filter((r) => r.shut).map((r) => r.name),
      [],
      "a name over a wall",
    );
    assert.ok(
      closed.length <= named.length / 20,
      `${city}: ${closed.length} of ${named.length} are closed: ${closed.map((r) => r.name).join(", ")}`,
    );
    for (const s of own.stories)
      s.rooms.forEach((r, k) => {
        if (r.shut || !r.door || r.fitted || r.area < 12) return;
        const n = fill(r, s.floor, [...pieces, ...kit], k + 1 + s.level * 400).length;
        if (n < Math.max(2, Math.min(40, r.area * 0.03)))
          thin.push(
            `${city}, level ${s.level}, ${r.name || r.kind} at ${r.at.map(Math.round)}: ${n} things on ${Math.round(r.area)} m2`,
          );
      });
  }
  assert.deepEqual(thin, []);
});
