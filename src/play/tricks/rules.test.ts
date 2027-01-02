import assert from "node:assert/strict";
import { test } from "node:test";
import { rows as rides } from "../player/move.ts";
import {
  begins,
  begun,
  type Combo,
  type Doing,
  doable,
  goes,
  lineOf,
  type Now,
  strung,
  type Trick,
  thrownBy,
  tipped,
  tricks,
  turned,
  turnsInto,
  watches,
  worth,
} from "./rules.ts";

const DT = 1 / 60,
  G = 9.81,
  now = (more: Partial<Now>): Now => ({ ride: "board", speed: 6, air: false, hop: false, way: [0, 0], ...more }),
  id = (n: Now, since = 0): string | undefined => begins(n, since)?.id,
  row = (name: string): Trick => tricks.find((t) => t.id === name)!;
const until = (first: Doing, at: (t: number) => Now): { t: number; end: string; most: number } => {
  let d = first,
    most = 0;
  for (let t = DT; t < 20; t += DT) {
    const { doing, end } = goes(d, at(t), DT);
    d = doing;
    most = Math.max(most, d.pitch);
    if (end) return { t, end, most };
  }
  return { t: 20, end: "never", most };
};

test("a hop alone stays a hop on the board, and each side of it is a trick of its own", () => {
  assert.equal(id(now({ air: true })), undefined);
  assert.deepEqual(
    [
      [-1, 0],
      [1, 0],
      [0, 1],
      [0, -1],
    ].map((way) => id(now({ air: true, way: way as [number, number] }), 0.1)),
    ["kickflip", "heelflip", "shove-it", "grab"],
  );
  assert.equal(id(now({ hop: true, way: [0, -1] })), "manual");
});
test("a horse rears where it stands, needs the stick while it trots, and does neither at a gallop", () => {
  const horse = (speed: number, way: [number, number]) => id(now({ ride: "horse", speed, hop: true, way }));
  assert.deepEqual(
    [horse(0, [0, 0]), horse(4, [0, 0]), horse(4, [0, -1]), horse(4, [0, 1]), horse(10, [0, -1])],
    ["rear", undefined, "rear", "buck", undefined],
  );
});
test("no two tricks of one ride begin in the same way, and none is for something that has a steering wheel", () => {
  for (const t of tricks)
    for (const r of t.rides) assert.ok(r in rides && !("engine" in rides[r as keyof typeof rides]), `${t.id} on ${r}`);
  for (const ride of new Set(tricks.flatMap((t) => t.rides))) {
    const all = doable(ride).flatMap((t) =>
      (t.both && t.way ? [t.way, t.way.map((v) => -v)] : [t.way]).map((w) => `${t.starts} ${w}`),
    );
    assert.equal(new Set(all).size, all.length, ride);
  }
});
test("a trick in the air that begins at once is round before he lands, and one that begins too late is not", () => {
  for (const t of tricks.filter((one) => one.starts === "air" && !one.grabs && one.way))
    for (const ride of t.rides) {
      const air = 2 * Math.sqrt((2 * Math.max(t.up ?? 0, rides[ride as keyof typeof rides].hop)) / G),
        from = (late: number) =>
          until(begun(t, t.way as [number, number]), (s) => now({ ride, air: s + late < air })).end;
      assert.equal(from(0.08), "landed", `${t.id} on ${ride}`);
      assert.equal(from(air - t.seconds * 0.6), "missed", `${t.id} on ${ride}`);
    }
  assert.ok(Math.abs(turned({ ...begun(row("kickflip")), t: 9 }).roll - Math.PI * 2) < 1e-6);
  assert.ok(
    turned({ ...begun(row("spin"), [-1, 0]), t: 9 }).spin * turned({ ...begun(row("spin"), [1, 0]), t: 9 }).spin < 0,
  );
});
test("whoever still holds his deck when he lands falls, and whoever let go does not", () => {
  const grab = (most: number) =>
    until(begun(row("grab"), [0, -1]), (t) => now({ air: t < 0.9, way: t < most ? [0, -1] : [0, 0] })).end;
  assert.deepEqual([grab(0.5), grab(2)], ["landed", "missed"]);
});
test("a plain hop becomes the trick that he asks for while it is young", () => {
  const hop = begun(row("hop")),
    at = (since: number) => turnsInto(hop, now({ ride: "bike", air: true, way: [1, 0] }), since)?.id;
  assert.deepEqual([at(0.1), at(0.6)], ["spin", undefined]);
  assert.equal(turnsInto(begun(row("spin")), now({ ride: "bike", air: true, way: [1, 0] }), 0.1), null);
});
test("a wheel stays up for as long as he holds it, comes down when he lets go, and throws him when he never does", () => {
  for (const [name, ride, way] of [
    ["wheelie", "bike", [0, -1]],
    ["stoppie", "motorcycle", [0, 1]],
    ["manual", "board", [0, -1]],
  ] as const) {
    const held = (most: number) => until(begun(row(name)), (t) => now({ ride, speed: 12, hop: t < most, way })),
      short = held(1.2),
      { holds } = row(name);
    assert.ok(
      short.end === "landed" && short.t > 1.2 && short.t < 1.8 && Math.abs(short.most - holds!.pitch) < 3,
      `${name} ${JSON.stringify(short)}`,
    );
    assert.equal(held(20).end, "missed", name);
  }
  assert.ok(
    until(begun(row("wheelie")), (t) => now({ ride: "bike", hop: t > 0.25 && t < 2, way: [0, -1] })).t > 2,
    "the key is only known to be held after a quarter of a second",
  );
  assert.equal(
    until(begun(row("wheelie")), (t) => now({ ride: "bike", hop: true, speed: t < 1 ? 5 : 1 })).end,
    "landed",
  );
  assert.ok(
    turned({ ...begun(row("stoppie")), pitch: 20 }).pitch < 0 &&
      turned({ ...begun(row("wheelie")), pitch: 20 }).pitch > 0,
  );
});
test("on one wheel the axle that he stands on does not move", () => {
  for (const [pitch, x] of [
    [0.2, -0.52],
    [0.6, -0.52],
    [-0.4, 0.52],
  ]) {
    const { ahead, up } = tipped("bike", pitch),
      y = 0.35;
    assert.ok(
      Math.hypot(
        ahead + x * Math.cos(pitch) - y * Math.sin(pitch) - x,
        up + x * Math.sin(pitch) + y * Math.cos(pitch) - y,
      ) < 1e-9,
      `${pitch}`,
    );
  }
});
test("a horse never throws him, and over the bars he flies further than off the back wheel", () => {
  for (const t of tricks.filter((one) => one.rides.includes("horse")))
    assert.equal(until(begun(t), () => now({ ride: "horse", speed: 3 })).end, "landed");
  assert.ok(thrownBy(row("stoppie"))[0] > thrownBy(row("wheelie"))[0]);
});
test("different tricks close together are worth more, the same one again less, and a pause ends it", () => {
  const done = (names: string[], gap = 1): number[] => {
    let was: Combo | null = null;
    return names.map((n, k) => {
      const { combo, pays } = strung(was, row(n), k * gap);
      was = combo;
      return pays / row(n).points;
    });
  };
  assert.deepEqual(done(["kickflip", "heelflip", "shove-it"]), [1, 2, 3]);
  assert.deepEqual(done(["kickflip", "kickflip"]), [1, 0.4]);
  assert.deepEqual(done(["kickflip", "heelflip"], 9), [1, 1]);
  assert.ok(worth(row("wheelie"), 0.4) === 0 && worth(row("wheelie"), 3) > worth(row("wheelie"), 1));
});
test("a plain hop is no news, and praise is one line", () => {
  assert.equal(lineOf({ ids: ["hop"], t: 0 }, 4), null);
  assert.equal(lineOf({ ids: ["kickflip"], t: 0 }, 30), "Kickflip, 30 points");
  assert.equal(lineOf({ ids: ["hop", "spin", "hop"], t: 0 }, 12), "3 in a row, 12 points. Now they are looking.");
});
test("some of those near him look, a few clap, and nobody claps for a fall or from far away", () => {
  const all = (good: boolean, far: number) => {
    let claps = 0;
    return Array.from({ length: 200 }, (_, k) => {
      const w = watches(k * 0.37 + 0.1, 3, far, { good, many: 1, claps });
      if (w?.claps) claps += 1;
      return w;
    }).flatMap((w) => (w ? [w.claps] : []));
  };
  assert.ok(all(true, 8).length > 80 && all(true, 8).filter(Boolean).length === 2);
  assert.equal(all(false, 8).filter(Boolean).length, 0);
  assert.equal(all(true, 40).length, 0);
});
