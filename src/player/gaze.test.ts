import assert from "node:assert/strict";
import { test } from "node:test";
import { aloft, type Helm } from "../planes/run.ts";
import { aerobatic, over } from "../planes/stunts.ts";
import { gaze } from "./gaze.ts";

const DT = 1 / 60,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
type V = [number, number, number];
const mix = (a: V, b: V, x: number, y: number): V => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y],
  unit = (a: V): V => {
    const l = Math.hypot(...a);
    return mix(a, a, 1 / l, 0);
  },
  cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** What the camera sees while he pulls for so long: the way it looks and where its top is, as rig.ts turns it. */
const films = (
  pulls: number,
  { side = 0, tilt = 0.2, calm = false, eyes = false } = {},
): { way: V; top: V; t: number; act: string | null }[] => {
  const sight = gaze(),
    all: { way: V; top: V; t: number; act: string | null }[] = [];
  let run = { ...aloft(0, 600, "fighter"), v: 200 },
    look = 0.2;
  for (let t = 0; t < 10; t += DT) {
    const helm: Helm = { ahead: 1, side, hurry: false, up: 0, tilt, look },
      was = run,
      n = aerobatic(was, helm, { pull: t < pulls ? 1 : 0, roll: 0, brake: false }, DT, (_, lift) => lift > 40, true);
    run = n.run as typeof run;
    look += n.turned;
    if (n.began === "rights") {
      look += Math.PI;
      sight.flips();
    }
    if (over(run) || over(was)) {
      look += wrap(run.face - look) * (1 - Math.exp(-5 * DT));
      tilt = Math.max(-1.45, Math.min(1.45, Math.asin(Math.sin(run.pitch))));
    }
    const g = sight.step(DT, run, { tilt, fore: 0, high: 1.7, eyes, calm }),
      c = Math.cos(look),
      s = Math.sin(look),
      way: V = [c * Math.cos(g.tilt), s * Math.cos(g.tilt), Math.sin(g.tilt)],
      high: V = [-c * Math.sin(g.tilt), -s * Math.sin(g.tilt), Math.cos(g.tilt)],
      by = g.turns?.roll ?? 0;
    const tops = unit(
        mix(
          [0, 0, 1],
          mix(high, cross(way, high), Math.cos(by), Math.sin(by)),
          1 - (g.turns?.share ?? 0),
          g.turns?.share ?? 0,
        ),
      ),
      top = unit(mix(tops, way, 1, -dot(tops, way)));
    all.push({ way, top, t, act: run.aero?.act ?? null });
  }
  return all;
};
test("the picture never flips, however long he pulls and wherever he looked before", () => {
  for (const eyes of [false, true])
    for (const tilt of [-0.3, 0.2, 1.1])
      for (const side of [0, 1])
        for (const pulls of [0.5, 1.2, 1.8, 2.3, 2.8, 3.2, 3.6, 4.5, 9]) {
          const all = films(pulls, { tilt, side, eyes });
          for (let k = 1; k < all.length; k += 1)
            for (const [a, b] of [
              [all[k - 1].way, all[k].way],
              [all[k - 1].top, all[k].top],
            ])
              assert.ok(
                dot(a, b) > Math.cos(0.17),
                `pulled ${pulls} s from ${tilt}: ${Math.acos(dot(a, b)).toFixed(2)} at ${all[k].t.toFixed(2)} s, ${all[k].act}`,
              );
        }
});
test("over the top it hangs upside down with the plane, and afterwards the sky is up again", () => {
  const all = films(9),
    half = films(2.6);
  assert.ok(all.some((s) => s.top[2] < -0.9));
  assert.ok(half[half.length - 1].top[2] > 0.95);
});
test("whoever asked for less movement keeps the ground below him", () => {
  for (const s of films(9, { calm: true })) assert.ok(s.top[2] > 0.7, `${s.t}`);
});
