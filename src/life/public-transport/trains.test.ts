import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { at, open, type Raw, rail, running, spot, TRAIN, TUNNEL } from "./timetable.ts";
import { long, parts, places } from "./train-cars.ts";

interface Rails extends Raw {
  edges: number[];
  stations: { name: string; under: boolean; platforms: { at: number[]; z: number }[] }[];
}
const home = new URL("../../../builder/", import.meta.url),
  file = existsSync(new URL("cache/", home))
    ? readdirSync(new URL("cache/", home))
        .filter((f) => /^buses\d+_.*json$/.test(f))
        .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]) || a.localeCompare(b))
        .at(-1)
    : undefined;
const raw = file
    ? (JSON.parse(readFileSync(new URL(`cache/${file}`, home), "utf8")) as { trains?: Rails }).trains
    : undefined,
  book = raw ? open(raw, TRAIN) : null,
  real = { skip: !book };
const doorsOf = () =>
  new Map(
    (
      JSON.parse(readFileSync(new URL("page/models/rides/transit.json", home), "utf8")) as {
        id: string;
        doors: number[];
      }[]
    ).map((s) => [s.id, s.doors]),
  );
const beside = (steps: number[], x: number, y: number): number => {
  let best = Infinity,
    px = 0,
    py = 0;
  for (let k = 0; k < steps.length; k += 2) {
    const qx = px + steps[k] / 10,
      qy = py + steps[k + 1] / 10;
    if (k) {
      const ux = qx - px,
        uy = qy - py,
        t = Math.max(0, Math.min(1, ((x - px) * ux + (y - py) * uy) / (ux * ux + uy * uy || 1)));
      best = Math.min(best, Math.hypot(x - px - ux * t, y - py - uy * t));
    }
    px = qx;
    py = qy;
  }
  return best;
};

test("at an open station every door of the train is beside a platform, at the height of its floor", real, () => {
  const doors = doorsOf(),
    done = new Set<number>();
  for (const trip of book!.trips)
    trip.stops.forEach((stop, k) => {
      const station = raw!.stations.find((s) => s.name === book!.stops[stop][2]);
      if (done.has(stop) || !station || station.under) return;
      done.add(stop);
      const side = Math.sign(raw!.edges[stop]) * 1.315;
      assert.notEqual(side, 0, `${station.name} has no side`);
      for (const c of places(book!.path(trip.path), trip.dist[k]))
        for (const d of doors.get(c.id) ?? []) {
          const x = c.x + c.dx * d + c.dy * side,
            y = c.y + c.dy * d - c.dx * side,
            near = Math.min(...station.platforms.map((p) => beside(p.at, x, y))),
            step = Math.min(...station.platforms.map((p) => Math.abs(p.z - 0.35 - c.z - c.rise * d)));
          assert.ok(near < 1.5, `${station.name}: a door ${near.toFixed(1)} m from the platform`);
          assert.ok(step < 0.6, `${station.name}: a step of ${step.toFixed(2)} m`);
        }
    });
  assert.ok(done.size >= 12);
});
test("the cars stay coupled in every curve", real, () => {
  for (const way of [0, 1])
    for (let s = long; s < book!.path(way).long - long; s += 7) {
      const all = places(book!.path(way), s);
      for (let k = 0; k < all.length - 1; k += 1) {
        const [a, b] = [all[k], all[k + 1]],
          [, head, tail] = parts[k % parts.length],
          gap = Math.hypot(a.x - a.dx * (tail - head) - b.x, a.y - a.dy * (tail - head) - b.y);
        assert.ok(gap < (k % parts.length === parts.length - 1 ? 7 : 0.25), `a gap of ${gap.toFixed(2)} m at ${s}`);
      }
    }
});
test("two trains never share a piece of track", real, () => {
  for (let t = 0; t < 86400; t += 20)
    for (const way of [0, 1]) {
      const on = running(book!.trips, t)
        .filter((r) => r.path === way && t >= r.times[0] && t <= r.times[r.times.length - 1])
        .map((r) => at(r, book!.path(way), t).s)
        .sort((a, b) => a - b);
      for (let k = 1; k < on.length; k += 1)
        assert.ok(on[k] - on[k - 1] > long + 20, `${on[k] - on[k - 1]} m between trains at ${t}`);
    }
});
test("a train starts, brakes and runs like a train", real, () => {
  for (const trip of book!.trips.filter((_, k) => k % 60 === 0)) {
    const path = book!.path(trip.path);
    let last = at(trip, path, trip.from);
    for (let t = trip.from; t < trip.to; t += 0.25) {
      const now = at(trip, path, t),
        change = Math.abs(now.v - last.v) / 0.25;
      assert.ok(
        now.s >= last.s - 1e-6 && now.v < 26 && change < 2.6,
        `trip ${trip.id} at ${t}: ${now.v} m/s, change ${change}`,
      );
      last = now;
    }
  }
});
test("the rails lie on open ground, on a viaduct or in a tunnel, and never climb like a road", real, () => {
  for (const way of [0, 1]) {
    const path = book!.path(way);
    path.far.forEach((s, k) => {
      if (path.kind[k] !== TUNNEL)
        assert.ok(
          path.low![k] < path.z![k] + 0.9,
          `ground ${(path.low![k] - path.z![k]).toFixed(1)} m over the rails at ${spot(path, s).x.toFixed()}`,
        );
      if (s > 20)
        assert.ok(
          Math.abs(rail(path, s) - rail(path, s - 20)) < 20 * 0.075,
          `too steep at ${spot(path, s).x.toFixed()}`,
        );
    });
  }
});
