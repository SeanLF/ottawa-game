import assert from "node:assert/strict";
import { test } from "node:test";
import bank from "../../base/sound/bank.json" with { type: "json" };
import posts from "../../play/police/guards.json" with { type: "json" };
import shows from "../events/firework-shows.json" with { type: "json" };
import { DRUMS, handAt, STICKS, STRIKES } from "./hand-grips.ts";
import { beatAt, meets, nowOf, pieces, placeAt, stand, table, wayOf } from "./marcher-roles.ts";
import { drill, GUARD, type One, onMap, placeOf, showOf, type Unit } from "./parade-schema.ts";
import { dueOf, idle, turned } from "./parade-timing.ts";
import { minds } from "./spectators.ts";

const MEMORIAL = { x: 87.407, y: 342.872 },
  near = (a: number, b: number, by: number, says?: string): void => {
    assert.ok(Math.abs(a - b) <= by, `${says ?? ""} ${a} is not ${b}`);
  };
const marches = Object.keys(table.ways).map((name) => [name, showOf(name).units[0].march] as const),
  guard = showOf(GUARD),
  everybody = guard.units.flatMap((unit) => unit.people.map((one) => [unit, one] as const)),
  where = (unit: Unit, one: One, t: number) => placeOf(unit, nowOf(unit.march, t), one);

test("nobody of the band comes within 80 metres of the War Memorial, on any way", () => {
  for (const [name, march] of marches)
    for (let t = 0; t < march.over; t += 1)
      for (const p of table.people) {
        const at = stand(march, nowOf(march, t), p);
        assert.ok(Math.hypot(at.x - MEMORIAL.x, at.y - MEMORIAL.y) >= 80, `${name} after ${t} s`);
      }
});
test("a way has no gap and no kink, bends included", () => {
  for (const [name, { way }] of marches)
    for (let s = 0.1; s < way.long + 5; s += 0.1) {
      const a = placeAt(way, s - 0.1, 0),
        b = placeAt(way, s, 0);
      near(Math.hypot(b.x - a.x, b.y - a.y), 0.1, 0.002, `${name} at ${s.toFixed(1)}`);
      near(Math.cos(b.face - a.face), 1, 0.001, name);
    }
});
test("in a bend the inner one makes shorter paces than the outer one, and they stay side by side", () => {
  const way = wayOf(
      [
        [0, 0],
        [30, 0],
        [30, 30],
      ],
      9,
    ),
    left = placeAt(way, 30 - 9 + 7, 1.95),
    right = placeAt(way, 30 - 9 + 7, -1.95);
  assert.ok(left.pace < 0.85 && right.pace > 1.15);
  near(Math.hypot(left.x - right.x, left.y - right.y), 3.9, 1e-6);
});
test("a foot comes down on every beat of the recordings, with no jump between two of them", () => {
  let gone = 0,
    from = 0;
  for (const p of [...pieces, ...pieces]) {
    for (const [k, t] of p.beats.entries()) near(beatAt(pieces, from + t + 1e-6).beats, gone + k, 1e-3, p.clip);
    gone += p.beats.length;
    from += p.lasts;
  }
  for (let t = 0.02, was = beatAt(pieces, 0).beats; t < 240; t += 0.02) {
    const { beats } = beatAt(pieces, t);
    assert.ok(beats >= was && beats - was < 0.05, `at ${t.toFixed(2)}`);
    was = beats;
  }
});
test("they stand for the rolls, step off with the left foot, make an even number of paces and stand again", () => {
  for (const [name, march] of marches) {
    assert.equal(march.paces % 2, 0);
    assert.equal(table.stands % 2, 0);
    const before = nowOf(march, pieces[0].beats[table.stands - 1]),
      after = nowOf(march, march.halts + 1);
    assert.deepEqual([before.along, before.walks, before.plays], [0, 0, true], name);
    near(after.along, march.paces * table.step, 1e-6, name);
    assert.equal(after.walks, 0);
    assert.ok(march.quiet >= march.halts && !nowOf(march, march.quiet + 1).plays);
  }
});
test("every beat carries all of them one pace on, whatever the beat of the hand that plays", () => {
  const [, march] = marches[0];
  for (let k = 12; k < 100; k += 1)
    near(nowOf(march, pieces[0].beats[k + 1]).along - nowOf(march, pieces[0].beats[k]).along, table.step, 1e-6);
});
test("the sticks lie on the skin when they strike, and above it in between", () => {
  for (const does of ["side", "tenor", "bass"] as const)
    for (const side of [1, -1] as const) {
      const { every, left, right } = STRIKES[does],
        { at, deep } = DRUMS[does],
        tip = (beat: number) => {
          const { spot, way } = handAt(does, side, beat)!;
          return spot.map((q, k) => q + way![k] * STICKS[does].long);
        };
      const off = (beat: number): number => {
          const [x, y] = tip(beat);
          return does === "bass" ? Math.abs(x) - deep / 2 : y - at[1];
        },
        hits = side > 0 ? left : right;
      for (let b = hits; b < 4; b += every) {
        near(off(b), 0.02, 0.05, `${does} strikes at ${b}`);
        assert.ok(off((b + every / 2) % 4) > off(b) + 0.08, `${does} lifts after ${b}`);
      }
    }
});
test("no two of them stand in one place, and everybody has a neighbour at arm's length or more", () => {
  for (const [k, a] of table.people.entries())
    for (const b of table.people.slice(k + 1))
      assert.ok(Math.hypot((a.rank - b.rank) * table.ranks, (a.file - b.file) * table.files) > 1.2);
});
test("they come in summer at eleven and four when it is dry, and to LeBreton on Canada Day", () => {
  const at = (month: number, hour: number, day = 12, wet = 0) => dueOf({ month, hour, day, wet });
  assert.deepEqual([at(7, 11), at(6, 16.5), at(8, 11.9)], ["hill", "hill", "hill"]);
  assert.deepEqual([at(5, 11), at(9, 16), at(7, 12), at(7, 9.9), at(7, 11, 12, 0.6)], [null, null, null, null, null]);
  assert.equal(at(7, 11, 1), "lebreton");
});
test("the guard changes at ten from 22 June to 31 August when it is dry", () => {
  const at = (month: number, day: number, hour = 10, wet = 0) => dueOf({ month, hour, day, wet });
  assert.deepEqual([at(6, 22), at(7, 15), at(8, 31), at(7, 1)], [GUARD, GUARD, GUARD, GUARD]);
  assert.deepEqual(
    [at(6, 21), at(9, 1), at(7, 15, 9.9), at(7, 15, 11.5), at(7, 15, 10, 0.6)],
    [null, null, null, "hill", null],
  );
});
test("the guard has 24 people in two ranks that face each other on the lawn while the band is quiet", () => {
  const [, old, fresh] = guard.units,
    t = guard.list[0].lasts + guard.list[1].lasts + guard.list[2].lasts + 5;
  assert.equal(old.people.length + fresh.people.length, 24);
  assert.equal(nowOf(old.march, t).plays, false);
  const a = where(old, old.people[4], t),
    b = where(fresh, fresh.people[4], t);
  near(Math.cos(a.face - b.face), -1, 1e-3, "they face each other:");
  const [ox, oy] = [b.x - a.x, b.y - a.y];
  assert.ok(ox * Math.cos(a.face) + oy * Math.sin(a.face) > 5, "with room in between");
});
test("in the guard's parade nobody walks into anybody, and nobody comes near the War Memorial", () => {
  for (let t = 0; t < guard.over; t += 0.5) {
    const all = everybody.map(([unit, one]) => where(unit, one, t));
    for (const [k, a] of all.entries()) {
      assert.ok(Math.hypot(a.x - MEMORIAL.x, a.y - MEMORIAL.y) >= 80);
      for (let j = k + 1; j < all.length; j += 1) {
        const b = all[j];
        assert.ok(
          Math.hypot(a.x - b.x, a.y - b.y) > 0.55,
          `${k} and ${j} after ${t} s: ${Math.hypot(a.x - b.x, a.y - b.y).toFixed(2)} m`,
        );
      }
    }
  }
});
test("nobody of a parade walks through an officer who stands on the Hill, or through the Centennial Flame", () => {
  const stands = posts.places["Parliament Hill"].posts
      .filter((p) => p.kind !== "walks" && !("dream" in p))
      .flatMap((p) => p.at.map(([x, y]) => [x, y, p.kind === "car" ? 3.5 : 0.9])),
    all = [...stands, [-153.54, 341.33, 3.2]];
  for (const name of [GUARD, ...Object.keys(table.ways)]) {
    const { units, over } = showOf(name);
    for (const unit of units)
      for (const one of unit.people)
        for (let t = 0; t < over; t += 0.5) {
          const p = where(unit, one, t);
          for (const [x, y, room] of all)
            assert.ok(
              Math.hypot(p.x - x, p.y - y) > room,
              `${name} ${one.does} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)} after ${t} s`,
            );
        }
  }
});
test("nobody of the guard jumps, and whoever steps out alone comes back to his own place", () => {
  for (const [unit, one] of everybody)
    for (let t = 0.1, was = where(unit, one, 0); t < guard.over; t += 0.1) {
      const now = where(unit, one, t),
        far = Math.hypot(now.x - was.x, now.y - was.y);
      assert.ok(
        far < 0.32,
        `${one.rank} ${one.file} goes ${far.toFixed(2)} m in a tenth of a second at ${t.toFixed(1)} s`,
      );
      was = { ...now };
    }
  for (const { who, rank, file } of drill.steps) {
    const unit = guard.units[who === "old" ? 1 : 2],
      one = unit.people.find((p) => p.rank === rank && p.file === file)!,
      t = unit.march.halts,
      now = nowOf(unit.march, t),
      home = stand(unit.march, now, one),
      at = where(unit, one, t);
    if (who === "old") near(Math.hypot(home.x - at.x, home.y - at.y), 0, 1e-6, "the relieved sentry is back:");
  }
});
test("the new sentries stand where the old ones stood", () => {
  const sentries = (who: "old" | "new") =>
    drill.steps.filter((q) => q.who === who).map((q) => q.goes.filter((g) => g.to).at(-1)!.to!);
  for (const [k, spot] of sentries("old").entries())
    near(Math.hypot(...(onMap(spot).map((q, j) => q - onMap(sentries("new")[k])[j]) as [number, number])), 0, 1e-6);
});
test("they fall in and out only where he does not see it, and rest in between", () => {
  const go = { due: "hill", over: 100, wet: false };
  assert.equal(turned(idle(), 1, { ...go, sees: true }).way, null);
  const on = turned(idle(), 1, { ...go, sees: false });
  assert.equal(on.way, "hill");
  assert.equal(turned({ ...on, since: 200 }, 1, { ...go, sees: true }).way, "hill");
  const off = turned({ ...on, since: 200 }, 1, { ...go, sees: false });
  assert.equal(off.way, null);
  assert.equal(turned(off, 1, { ...go, sees: false }).way, null);
  assert.equal(turned(off, table.rests + 1, { ...go, sees: false }).way, "hill");
});
test("people stop beside the band, never in the lane before it", () => {
  const band = { x: 0, y: 0, face: 0, half: 5, quiet: false };
  assert.equal(minds(band, { x: 12, y: 0 }, 0.1), null);
  assert.equal(minds(band, { x: 3, y: 9 }, 0.1), "stand");
  assert.equal(minds({ ...band, quiet: true }, { x: 3, y: -9 }, 0.1), "claps");
  assert.equal(minds(band, { x: 3, y: 60 }, 0.1), null);
});
test("the tunes are in the bank with their source and a free licence", () => {
  for (const { clip } of pieces) {
    const row = bank.find((b) => b.id === clip);
    assert.ok(row && /^Public domain|^CC/.test(row.licence) && row.from.startsWith("https://"), clip);
  }
});
test("whoever comes by the search has them march toward him, near enough to see and not past him yet", () => {
  const hill = showOf("hill").units[0].march,
    [x, y, look] = shows.found.find((e) => e.id === "pipes")!.see,
    t = meets(hill, { x, y }),
    p = stand(hill, nowOf(hill, t), { rank: 0, file: 0 }),
    far = Math.hypot(p.x - x, p.y - y);
  assert.ok(far > 35 && far < 56, `${far}`);
  assert.ok(((p.x - x) * Math.cos(look) + (p.y - y) * Math.sin(look)) / far > 0.85, "he looks at them");
  assert.ok(hill.halts - t > 25, `${hill.halts - t} s of marching left`);
  assert.equal(meets(hill, { x: 5000, y: 0 }), 0);
});
test("whoever comes to the guard by the search sees them come in, and stands in nobody's way", () => {
  const { march } = guard.units[0],
    {
      see: [x, y, look],
      hours,
      months,
    } = shows.found.find((e) => e.id === "guard")!,
    t = meets(march, { x, y }, guard.near),
    p = stand(march, nowOf(march, t), { rank: 0, file: 0 }),
    far = Math.hypot(p.x - x, p.y - y);
  assert.ok(far > 15 && far < guard.near && march.halts - t > 20, `${far} m after ${t} s`);
  assert.ok(((p.x - x) * Math.cos(look) + (p.y - y) * Math.sin(look)) / far > 0.7, "he looks at them");
  for (let s = t; s < guard.over; s += 0.5)
    for (const [unit, one] of everybody) {
      const at = where(unit, one, s);
      assert.ok(Math.hypot(at.x - x, at.y - y) > 2.5, `${one.does} after ${s} s`);
    }
  for (const month of months) assert.equal(dueOf({ month, hour: hours[0], day: 15, wet: 0 }), GUARD);
});
