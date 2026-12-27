import assert from "node:assert/strict";
import { test } from "node:test";
import {
  along,
  birds,
  fearOf,
  type Flock,
  flown,
  geese,
  type Ground,
  type Him,
  type Home,
  homes,
  inMonth,
  landing,
  longOf,
  manyAt,
  type Passer,
  settle,
  slot,
  steps,
} from "./flock.ts";
import { readFileSync } from "node:fs";
import { found, FOUND, pack as packed, PELTS, unpack } from "./found.ts";
import { type Beast as Animal } from "./beasts.ts";
import { clearTo, comesAt, inView, lookouts, meets, type View, type Visit, visiting } from "./visit.ts";
import { curl, FAR, KINDS, loft, LOFTED, NEAR, PART, shapes, through, tipOf } from "./loft.ts";
import { biteOf, charge, mountOf } from "./temper.ts";
import table from "./wild.json" with { type: "json" };
import rides from "../player/rides.json" with { type: "json" };
import { awake, type Beast, beasts, escape, type Pack, prowls, type Range, settles, shyOf } from "./beasts.ts";
import { stemAt, stemOf } from "./trunk.ts";
import { away as absent } from "./away.ts";
import { known } from "../chrome/known.ts";
import { KINDS as TREES } from "../green/kinds.ts";
import { drey, habits, refuge, scurry, type Woods } from "./squirrel.ts";
import { poseOf } from "./pose.ts";

const DT = 1 / 30,
  luckOf = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const flat: Ground = { fits: () => true, height: () => 0, clear: () => 0 },
  away: Him = { x: 500, y: 0, far: 500, speed: 0, rides: false, lift: 0 };
const flock = (seed: number, many = 12, month = 7): Flock => {
  const f = settle(
    geese,
    { of: "geese", name: "a", on: "lawn", at: [0, 0], r: 20, many: [many, many] },
    many,
    month,
    flat,
    luckOf(seed),
  );
  assert.ok(f);
  return f;
};
const run = (
  f: Flock,
  seconds: number,
  him: (t: number) => Him,
  from = 0,
  luck = luckOf(7),
  each: (t: number) => void = () => {},
): string[] => {
  const heard: string[] = [];
  for (let t = from; t < from + seconds; t += DT) {
    steps(geese, f, DT, t, him(t), false, flat, luck, (what) => {
      heard.push(what);
    });
    each(t);
  }
  return heard;
};
const least = (f: Flock, h: Pick<Him, "x" | "y">): number =>
  Math.min(...f.birds.map((b) => Math.hypot(b.x - h.x, b.y - h.y)));

test("all kinds have the same corners in the same order, for one draw call", () => {
  for (const g of [NEAR, FAR]) {
    const all = LOFTED.map((k) => loft(k, g, poseOf(k, "stand").turns));
    for (const l of all) {
      assert.equal(l.count, all[0].count);
      assert.deepEqual(l.index, all[0].index);
      assert.ok(l.cells.every(Number.isFinite));
    }
  }
});
test("a grazing bill reaches the grass and an alarmed head stands high", () => {
  for (const kind of KINDS) {
    const down = poseOf(kind, "graze"),
      up = poseOf(kind, "up"),
      low = tipOf(kind, down.turns, down.pitch).y,
      high = tipOf(kind, up.turns, up.pitch).y;
    assert.ok(low > -0.02 && low < 0.045, `${kind} grazes at ${low.toFixed(3)}`);
    assert.ok(
      high > low + 0.8 * tipOf(kind, poseOf(kind, "stand").turns, poseOf(kind, "stand").pitch).y,
      `${kind} looks from ${high.toFixed(2)}`,
    );
  }
});
test("no leg of a big one sticks out of its body where it begins, and no nose is an open hole", () => {
  for (const kind of LOFTED) {
    const { body, legs, head } = shapes[kind],
      [, wide, high] = head[head.length - 1];
    assert.ok(Math.max(wide, high) < 0.0085, `the nose of a ${kind}`);
    if (legs[0].hip[1] > 0.5 && legs.length > 1)
      for (const {
        side,
        rings: [[x, y, w]],
      } of legs)
        for (let a = 0; a < 6.28; a += 0.26) {
          const px = x + Math.cos(a) * w,
            out = Math.hypot(
              (side + Math.sin(a) * w) / through(body, px, 2),
              (y - through(body, px, 1)) / through(body, px, 3),
            );
          assert.ok(out < 1, `${kind} at ${out.toFixed(2)}`);
        }
  }
});
test("a slow walker comes nearer than a runner, and a car not near at all", () => {
  const at = (far: number, speed: number, rides: Him["rides"] = false) => fearOf(geese.shy, { far, speed, rides });
  assert.deepEqual(
    [
      at(20, 1.4),
      at(10, 1.4),
      at(5, 1.4),
      at(8, 9),
      at(12, 9, "heavy"),
      at(12, 0, "heavy"),
      at(18, 9, "heavy"),
      at(5, 8, "light"),
      at(5, 12, "light"),
    ],
    ["none", "heads", "walk", "fly", "fly", "none", "heads", "walk", "fly"],
  );
});
test("in summer they are everywhere, in winter only on the ice, in the neon city never", () => {
  const own = homes.filter((h) => h.of === "geese"),
    at = (month: number, city = "today") => own.filter((h) => manyAt(geese, h, month, city, 0.5) > 0);
  assert.equal(at(7).length, own.length - 1);
  assert.deepEqual(
    at(1).map((h) => h.on),
    ["ice"],
  );
  assert.equal(at(7, "cyberpunk").length, 0);
  assert.ok(own.every((h) => manyAt(geese, h, 7, "solarpunk", 1) <= geese.most));
});
test("he walks at them: they go out of his way and nobody flies", () => {
  const f = flock(3);
  f.rests = 1e9;
  const him = (t: number): Him => ({ x: -16 + Math.min(t * 1.2, 16), y: 0, far: 0, speed: 1.2, rides: false, lift: 0 }),
    heard = run(f, 22, him);
  assert.ok(least(f, him(22)) > 2.5, `${least(f, him(22))}`);
  assert.ok(!heard.includes("up"));
});
test("he comes too close: one goes for him, and lets him be when he is gone", () => {
  const f = flock(3),
    him: Him = { x: f.birds[0].x + 1.5, y: f.birds[0].y, far: 0, speed: 0.4, rides: false, lift: 0 };
  let most = 0,
    near = 99;
  const heard = run(
    f,
    3,
    () => him,
    0,
    luckOf(7),
    () => {
      const angry = f.birds.filter((b) => b.mood === "hiss");
      most = Math.max(most, angry.length);
      for (const b of angry) near = Math.min(near, Math.hypot(b.x - him.x, b.y - him.y));
    },
  );
  assert.equal(most, 1);
  assert.ok(near < 1.2 && near > 0.5, `${near}`);
  assert.ok(heard.includes("chased"));
  run(f, 20, () => away, 3);
  assert.ok(f.birds.every((b) => b.mood !== "hiss"));
});
test("a runner puts all of them into the air, and they come down 60 to 150 m off", () => {
  const f = flock(5, 16),
    him: Him = { x: f.birds[0].x - 6, y: f.birds[0].y, far: 0, speed: 9, rides: false, lift: 0 },
    was = f.birds.map((b) => [b.x, b.y]);
  assert.deepEqual(
    run(f, 1.2, () => him),
    ["up"],
  );
  assert.ok(f.birds.every((b) => b.mood === "fly" && b.z > 0));
  run(f, 20, () => away, 1.2);
  f.birds.forEach((b, k) => {
    const d = Math.hypot(b.x - was[k][0], b.y - was[k][1]);
    assert.ok(d > 40 && d < 175, `${d}`);
    assert.ok(b.z === 0 && !b.aloft && b.open < 0.05, `${b.z} ${b.open}`);
  });
});
test("a shot far off lifts them, and those with goslings run", () => {
  const f = flock(4, 14, 5),
    young = f.birds.filter((b) => b.kind === "gosling").length;
  assert.ok(young >= 3);
  steps(geese, f, DT, 1, away, false, flat, luckOf(1), () => {}, 100);
  assert.ok(f.birds.every((b) => b.mood === (b.family ? "away" : "fly")));
});
test("goslings stay with their mother", () => {
  const f = flock(4, 12, 5);
  let far = 0;
  run(
    f,
    90,
    () => away,
    0,
    luckOf(9),
    (t) => {
      if (t > 5)
        for (const b of f.birds) if (b.parent) far = Math.max(far, Math.hypot(b.x - b.parent.x, b.y - b.parent.y));
    },
  );
  assert.ok(far < 6, `${far}`);
});
test("they cross the road one behind the other and all arrive", () => {
  const f = flock(6),
    end = [30, 40];
  f.home = { ...f.home, path: [[2, 5], end] };
  f.next = 0.01;
  let crossed = 0,
    side = 0;
  run(
    f,
    150,
    () => ({ ...away, x: 60 }),
    1,
    luckOf(2),
    () => {
      if (!f.line) return;
      crossed += 1;
      if (f.line.s > 12 && f.line.s < f.line.long)
        for (const b of f.birds) {
          const [ax, ay] = [2, 5],
            dx = 28,
            dy = 35,
            l = Math.hypot(dx, dy);
          side = Math.max(side, Math.abs((b.x - ax) * dy - (b.y - ay) * dx) / l);
        }
    },
  );
  assert.ok(crossed > 0);
  assert.ok(side < 0.6, `${side}`);
  assert.ok(
    f.birds.every((b) => Math.hypot(b.x - end[0], b.y - end[1]) < 16),
    "all are over",
  );
});
test("they do not land on him, nor where nothing fits", () => {
  const luck = luckOf(3);
  for (let k = 0; k < 40; k += 1) {
    const p = landing(geese, [0, 0], { x: 8, y: 0 }, flat, "lawn", luck);
    assert.ok(
      p && Math.hypot(p.x - 8, p.y) > geese.flight.keeps && Math.hypot(p.x, p.y) >= 60 && Math.hypot(p.x, p.y) <= 150,
    );
  }
  assert.equal(landing(geese, [0, 0], { x: 8, y: 0 }, { fits: () => false }, "lawn", luck), null);
});
test("a flight begins and ends on the ground and goes over the roofs", () => {
  const f = { from: [0, 0, 1], to: [90, 0, 3], high: 20 };
  assert.deepEqual(
    [flown(f, 0), flown(f, 1)].map((p) => [p.x, Math.round(p.z * 100) / 100]),
    [
      [0, 1],
      [90, 3],
    ],
  );
  assert.ok(flown(f, 0.4).z > 18);
});
test("in a V nobody flies in another's place, and a line goes on past its end", () => {
  const all = Array.from({ length: 25 }, (_, k) => slot(k, geese.skein ?? { back: 0, side: 0 }));
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.back - b.back, a.side - b.side) > 1.2);
  assert.deepEqual(
    [
      longOf([
        [0, 0],
        [3, 4],
      ]),
      along(
        [
          [0, 0],
          [3, 4],
        ],
        10,
      ).x,
      along(
        [
          [0, 0],
          [3, 4],
        ],
        -5,
      ).y,
    ],
    [5, 6, -4],
  );
});
test("every place has a sort that knows what to do on its ground", () => {
  for (const h of homes) {
    const g = birds[h.of],
      b = beasts[h.of];
    assert.ok(
      h.of === "squirrels" ? h.on === "lawn" : b ? h.on !== "ice" && b.on.includes(h.on) : g?.does[h.on],
      `${h.of} on ${h.on} at ${h.name}`,
    );
    assert.ok(h.many[0] >= (b?.least ?? g?.least ?? 2) && h.many[1] >= h.many[0], h.name);
  }
});
test("only pigeons and gulls live in the neon city, and Solarpunk has more of the others", () => {
  const lives = (city: string): string[] =>
    Object.entries(birds)
      .filter(([, g]) => (g.cities[city] ?? 0) > 0)
      .map(([of]) => of);
  assert.deepEqual(lives("cyberpunk").sort(), ["gulls", "pigeons"]);
  assert.equal(habits.cities.cyberpunk, 0);
  for (const city of ["today", "old", "solarpunk"]) assert.equal(lives(city).length, Object.keys(birds).length, city);
  assert.ok(habits.cities.solarpunk > habits.cities.today && birds.ducks.cities.solarpunk > birds.ducks.cities.today);
});
test("pigeons step out of the way of the crowd and stay, and never come down on water", () => {
  const paved: Ground = { ...flat, fits: (_x, _y, on) => !!birds.pigeons.does[on] },
    home: Home = { of: "pigeons", name: "b", on: "square", at: [0, 0], r: 6, many: [16, 16] },
    f = settle(birds.pigeons, home, 16, 7, paved, luckOf(5)),
    passer = { x: -9, y: 0 };
  assert.ok(f);
  f.folk = [passer];
  let near = 9;
  for (let t = 0; t < 14; t += DT) {
    passer.x += 1.3 * DT;
    steps(birds.pigeons, f, DT, t, away, false, paved, luckOf(3), () => {});
    if (t > 1) near = Math.min(near, least(f, passer));
  }
  assert.ok(near > 0.12, `${near}`);
  assert.ok(f.birds.every((b) => b.mood !== "fly"));
  steps(birds.pigeons, f, DT, 15, away, false, paved, luckOf(3), () => {}, 50);
  assert.ok(f.birds.every((b) => b.mood === "fly") && (f.on === "square" || f.on === "lawn"));
});
test("a goose goes for somebody of the crowd who walks into the flock, he makes room, and it is not his feat", () => {
  const f = flock(3),
    at = f.birds[0],
    passer: Passer = { x: at.x + 1, y: at.y };
  at.mood = "graze";
  at.until = 99;
  f.folk = f.adults = [passer];
  const heard = run(f, 1, () => away, 1);
  assert.ok(f.angry?.at === passer && passer.shy && passer.shy.left > 0);
  assert.ok(heard.includes("honk") && !heard.includes("chased"));
  f.folk = f.adults = [];
  run(f, 12, () => away, 2);
  assert.equal(f.angry, null);
});
test("in June a hen leads her ducklings", () => {
  const f = settle(
    birds.ducks,
    { of: "ducks", name: "d", on: "water", at: [0, 0], r: 20, many: [6, 6] },
    6,
    6,
    flat,
    luckOf(8),
  );
  assert.ok(f);
  const young = f.birds.filter((b) => b.coat === "duckling");
  assert.ok(young.length >= 4 && young.every((b) => b.parent?.coat === "hen"));
});
const oak = { x: 6, y: 0, r: 0.3 },
  woods: Woods = {
    fits: () => true,
    height: () => 0,
    trees: (x, y, room) => (Math.hypot(oak.x - x, oak.y - y) < room ? [oak] : []),
  };
test("a squirrel runs up the far side of a tree before he is there and comes down when he is gone", () => {
  const [s] = drey(habits, { at: [2, 0], r: 1 }, 1, woods, luckOf(4)),
    luck = luckOf(6);
  assert.ok(s);
  const him: Him = { x: s.x - 5, y: 0, far: 0, speed: 1.4, rides: false, lift: 0 };
  let least1 = 99,
    high = 0,
    t = 0;
  for (; t < 5; t += DT) {
    him.x = Math.min(5, him.x + 1.4 * DT);
    scurry(habits, s, DT, t, him, [], woods, luck);
    high = Math.max(high, s.z);
    if (s.z < 1) least1 = Math.min(least1, Math.hypot(s.x - him.x, s.y - him.y));
  }
  assert.ok(high > 1.7 && least1 > 1.5, `${high} ${least1}`);
  assert.ok(
    Math.abs(Math.hypot(s.x - oak.x, s.y - oak.y) - oak.r * 0.65) < 0.05 && s.x > oak.x,
    "it clings to the far side",
  );
  for (; t < 9; t += DT) scurry(habits, s, DT, t, him, [], woods, luck);
  assert.ok(s.z > 1.7, "it stays while he waits");
  for (; t < 45; t += DT) scurry(habits, s, DT, t, away, [], woods, luck);
  assert.ok(s.z < 0.1 && s.lean === 0 && !s.aloft, `${s.z} ${s.does}`);
});
test("a squirrel rather takes a tree on its own side than one behind him, and none lives where no tree is", () => {
  assert.equal(
    refuge(
      [
        { x: 4, y: 0, r: 0.3 },
        { x: -6, y: 0, r: 0.3 },
      ],
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    )?.x,
    -6,
  );
  assert.equal(drey(habits, { at: [90, 0], r: 3 }, 4, woods, luckOf(4)).length, 0);
});
const beside = (f: Flock, off = 1.2): Him => ({
    x: f.birds[0].x + off,
    y: f.birds[0].y,
    far: 0,
    speed: 0.4,
    rides: false,
    lift: 0,
  }),
  bites = (heard: string[]): string[] =>
    heard.filter((w) => ["peck", "three in a row", "off the ride", "paint", "hiss"].includes(w)),
  calls = (f: Flock, seconds: number, him: Him, month = 7): string[] => {
    f.cold = month < 3;
    return run(f, seconds, () => him);
  };
test("his walk frightens no animal into the air, his run does", () => {
  for (const [of, g] of [...Object.entries(birds), ["squirrels", habits] as const])
    if (of !== "herons") assert.ok(g.shy.runs > rides.walk.cruise && g.shy.runs < rides.walk.hurry * 0.7, of);
});
test("an angry goose pecks once in 1.2 s, every third is three in a row, and two more join when he stays", () => {
  const f = flock(3),
    him = beside(f),
    when: number[] = [],
    luck = luckOf(7);
  let most = 0;
  const heard: string[] = [];
  for (let t = 0; t < 12; t += DT) {
    steps(geese, f, DT, t, him, false, flat, luck, (what) => {
      if (bites([what]).length) {
        heard.push(what);
        when.push(t);
      }
    });
    most = Math.max(most, f.birds.filter((b) => b.mood === "hiss").length);
  }
  assert.ok(heard.length >= 5, `${heard.length}`);
  assert.deepEqual(heard.slice(0, 4), ["peck", "peck", "three in a row", "peck"]);
  assert.ok(when.slice(1).every((t, k) => t - when[k] >= 1.19));
  assert.equal(most, geese.chase?.joins.most);
});
test("he runs and she does not get him, he walks and she does", () => {
  const flees = (speed: number): string[] => {
    const f = flock(3),
      start = beside(f, 4);
    f.birds = f.birds.filter((b) => b.x < start.x - 3);
    f.close = 9;
    return run(f, 6, (t) => ({ ...start, x: start.x + Math.max(0, t - 0.4) * speed, speed: Math.min(speed, 6) }));
  };
  assert.equal(bites(flees(rides.walk.hurry)).length, 0);
  assert.ok(bites(flees(3)).length > 0);
  assert.equal(charge(geese.pace, 0.5, 0.85), 0);
  assert.ok(charge(geese.pace, 6, 0.85) > rides.walk.cruise && charge(geese.pace, 6, 0.85) < rides.walk.hurry * 0.6);
});
test("a door or the War Memorial between them ends it, and it never begins there", () => {
  const f = flock(3),
    him = beside(f);
  run(f, 3, () => him);
  assert.ok(f.angry);
  run(f, 0.1, () => ({ ...him, calm: true }), 3);
  assert.equal(f.angry, null);
  assert.equal(bites(run(flock(3), 12, () => ({ ...him, calm: true }))).length, 0);
});
test("on a bike with speed on he falls, slowly he wobbles, a car only gets it in the paint and a horse not even that", () => {
  const peck = geese.chase?.peck;
  assert.ok(peck);
  assert.deepEqual(
    [
      biteOf(peck, { rides: "light", speed: 7 }, 1),
      biteOf(peck, { rides: "light", speed: 2 }, 1),
      biteOf(peck, { rides: "heavy", speed: 7 }, 3),
      biteOf(peck, { rides: "horse", speed: 3 }, 3),
    ],
    ["off the ride", "peck", "paint", "hiss"],
  );
  assert.deepEqual(
    ["bike", "horse", "car", null, true, false].map((r) => mountOf(r, table.rides)),
    ["light", "horse", "heavy", false, "heavy", false],
  );
  for (const name of [...table.rides.light, ...table.rides.horse]) assert.ok(name in rides, name);
});
test("one with goslings is angry from farther off, and in winter it takes longer", () => {
  const soon = (month: number, off: number): number => {
    const f = flock(4, 14, month),
      b = f.birds.find((o) => o.family) ?? f.birds[0];
    let at = Infinity;
    const him: Him = { x: b.x + off, y: b.y, far: 0, speed: 0.2, rides: false, lift: 0 };
    f.birds = f.birds.filter((o) => o === b || Math.hypot(o.x - him.x, o.y - him.y) > off);
    run(
      f,
      6,
      () => him,
      0,
      luckOf(2),
      (t) => {
        if (f.angry && at === Infinity) at = t;
      },
    );
    return at;
  };
  assert.ok(soon(5, 6.5) < 2, "family at 6.5 m");
  assert.equal(soon(7, 6.5), Infinity);
  assert.ok(soon(1, 2) > soon(7, 2) + 1);
});
test("he shoots: they fly up, come down near him once and go for him, and the next time they stay away", () => {
  const f = flock(3),
    him: Him = { ...beside(f, 5) },
    luck = luckOf(11);
  steps(geese, f, DT, 0, him, false, flat, luck, () => {}, 5, true);
  assert.ok(f.birds.every((b) => b.mood === "fly"));
  const heard = run(f, 14, () => him, DT, luck);
  assert.ok(bites(heard).length > 0 && f.grudge === "had");
  assert.ok(Math.hypot(f.birds[0].x - him.x, f.birds[0].y - him.y) < 40);
  steps(geese, f, DT, 20, him, false, flat, luck, () => {}, 5, true);
  run(f, 16, () => him, 20 + DT, luck);
  assert.ok(least(f, him) > 30, `${least(f, him)}`);
});
test("nobody walks through a goose: those before his feet flutter on", () => {
  const f = flock(9, 20);
  f.rests = 1e9;
  let near = 9,
    flew = 0;
  run(
    f,
    9,
    (t) => ({ x: -20 + t * 5, y: 0, far: 0, speed: 5, vx: 5, vy: 0, rides: false, lift: 0 }),
    0,
    luckOf(4),
    (t) => {
      near = Math.min(near, ...f.birds.map((b) => Math.hypot(b.x + 20 - t * 5, b.y, b.z)));
      flew = Math.max(flew, f.birds.filter((b) => b.mood === "fly").length);
    },
  );
  assert.ok(near > 0.45, `${near}`);
  assert.ok(flew > 0 && flew < f.birds.length, `${flew}`);
});
test("a child in the crowd is left alone, a grown one runs", () => {
  const f = flock(3),
    at = f.birds[0],
    passer: Passer = { x: at.x + 1, y: at.y };
  at.mood = "graze";
  at.until = 99;
  f.folk = [passer];
  assert.ok(!run(f, 1, () => away, 1).includes("scares"));
  f.adults = [passer];
  f.birds[0].mood = "graze";
  f.birds[0].x = passer.x - 1;
  f.birds[0].y = passer.y;
  assert.ok(run(f, 2, () => away, 2).includes("scares"));
});
test("the trunk of every tree stands over its foot, gets thinner upwards and turns with the tree", () => {
  for (const kind of TREES.keys()) {
    const stem = { kind, high: 12, wide: 10, turn: 0, rise: 0 },
      all = [0, 1, 2, 3].map((up) => stemAt(stem, up)),
      [foot] = all;
    assert.ok(Math.hypot(foot.x, foot.y) < 0.1 && foot.r > 0.1, TREES[kind]);
    all.slice(1).forEach((a, k) => {
      assert.ok(a.r <= all[k].r && a.r > 0.04 && Math.hypot(a.x, a.y) < 0.7, `${TREES[kind]} at ${k + 1} m`);
    });
    const half = stemAt({ ...stem, turn: Math.PI }, 3);
    assert.ok(Math.abs(half.x + all[3].x) < 1e-6 && Math.abs(half.y + all[3].y) < 1e-6);
  }
  assert.deepEqual(
    [
      stemOf([0, 0, 0, 10, 3, 1, 0.5], 0, 0).rise,
      stemOf([0, 0, 0, 14, 3, 1, 0.5], 0, 0).rise,
      stemOf([0, 0, 0, 10, 3, 1, 0], 0, 0).rise,
    ].map((v) => v > 0),
    [true, false, false],
  );
});
test("she waits until he is up again before she pecks", () => {
  const f = flock(3),
    him = beside(f);
  run(f, 3, () => him);
  assert.ok(f.angry?.pecks);
  assert.equal(bites(run(f, 6, () => ({ ...him, lies: true }), 3)).length, 0);
  assert.ok(f.angry && bites(run(f, 3, () => him, 9)).length > 0);
});
const field: Range = { fits: () => true, height: () => 0, bins: () => [] },
  calm: Him = { ...away, x: 900 };
const pack = (of: string, many: number, ground = field): Pack => {
  const p = settles(
    beasts[of],
    { of, name: "a", on: "lawn", at: [0, 0], r: 20, many: [many, many] },
    many,
    ground,
    calm,
    luckOf(4),
  );
  assert.ok(p);
  return p;
};
const prowl = (
  of: string,
  p: Pack,
  seconds: number,
  him: (t: number) => Him,
  {
    from = 0,
    ground = field,
    loud = Infinity,
    each = () => {},
  }: { from?: number; ground?: Range; loud?: number; each?: (t: number) => void } = {},
): string[] => {
  const heard: string[] = [],
    luck = luckOf(8);
  for (let t = from; t < from + seconds; t += DT) {
    prowls(beasts[of], p, DT, t, him(t), ground, luck, (what) => heard.push(what), loud);
    each(t);
  }
  return heard;
};
const near = (s: Beast, off: number, speed = 1): Him => ({
  x: s.x - off,
  y: s.y,
  far: 0,
  speed,
  rides: false,
  lift: 0,
});

test("the beasts of the night are out over midnight and sleep at noon", () => {
  assert.deepEqual(
    [
      [20, 5.5],
      [5, 21],
    ].flatMap((hours) => [23, 3, 12].map((hour) => awake(hours, hour))),
    [true, true, false, false, false, true],
  );
  for (const [of, { hours }] of Object.entries(beasts))
    assert.deepEqual(
      [21, 4, 12].map((hour) => awake(hours, hour)),
      of === "bears" ? [true, false, true] : [true, true, false],
      of,
    );
});
test("of the beasts only raccoons live in the neon city, and beavers and skunks not in winter", () => {
  const lives = (city: string, month: number): string[] =>
    Object.entries(beasts)
      .filter(([, b]) => (b.cities[city] ?? 0) * b.months[month - 1] > 0)
      .map(([of]) => of);
  assert.deepEqual(lives("cyberpunk", 7), ["raccoons"]);
  assert.deepEqual(lives("old", 7), lives("today", 7));
  assert.deepEqual(
    lives("today", 1).filter((of) => ["beavers", "skunks", "bears"].includes(of)),
    [],
  );
  for (const b of Object.values(beasts)) assert.ok(b.cities.solarpunk > b.cities.today || b === beasts.raccoons);
});
test("they wander for ten minutes and stay about their place", () => {
  for (const sort of Object.keys(beasts)) {
    const p = pack(sort, 2);
    let most = 0,
      still = 0;
    prowl(sort, p, 600, () => calm, {
      each: () => {
        for (const s of p.all) {
          most = Math.max(most, Math.hypot(s.x, s.y));
          still += s.v < 0.05 ? 1 : 0;
          assert.ok(Number.isFinite(s.x + s.y + s.z + s.face + s.phase));
        }
      },
    });
    assert.ok(most < 45, `${sort} went ${most} m`);
    assert.ok(
      p.all.every((s) => s.phase > 5),
      `${sort} never walked`,
    );
  }
});
test("the shy ones run before he is there, all together, and faster than he walks", () => {
  for (const sort of ["deer", "foxes", "rabbits", "raccoons"]) {
    const p = pack(sort, sort === "foxes" ? 1 : 3),
      [s] = p.all,
      h = beasts[sort];
    prowl(sort, p, 1, () => near(s, h.shy.flees * 2.2, 0));
    assert.ok(
      p.all.every((q) => q.act !== "flee"),
      `${sort} stay`,
    );
    const him = near(s, h.shy.flees * 0.8),
      was = Math.hypot(s.x - him.x, s.y - him.y);
    prowl(sort, p, 3, () => him, { from: 1 });
    assert.ok(Math.hypot(s.x - him.x, s.y - him.y) > was + 6, sort);
    assert.ok(
      p.all.every((q) => Math.hypot(q.x - him.x, q.y - him.y) > h.shy.flees),
      sort,
    );
    assert.ok(h.pace.flee > rides.walk.cruise, sort);
  }
});
test("a runner is noticed farther off, somebody high above not at all", () => {
  const h = beasts.deer;
  assert.ok(
    shyOf(h, { ...calm, speed: 9 }) > shyOf(h, { ...calm, speed: 2 }) &&
      shyOf(h, { ...calm, speed: 9, lift: 60 }) === 0,
  );
});
test("a skunk stays, lifts its tail and turns its back on him", () => {
  const p = pack("skunks", 1),
    [s] = p.all,
    x = s.x,
    him = near(s, 2);
  prowl("skunks", p, 2.5, () => him);
  assert.equal(s.act, "warn");
  assert.ok(Math.hypot(s.x - x, s.y - him.y) < 0.6 && Math.cos(s.face) > 0.95, `${s.face}`);
  assert.ok(s.tail[0] < -1);
});
test("a beaver slaps the water once, dives out of sight and comes up again elsewhere", () => {
  const p = pack("beavers", 1),
    [s] = p.all,
    was = { x: s.x, y: s.y },
    him = near(s, 6);
  let deep = 0;
  const heard = prowl("beavers", p, 5, () => him, {
    each: () => {
      deep = Math.max(deep, s.deep);
    },
  });
  assert.deepEqual(heard, ["slap"]);
  assert.equal(deep, 1);
  let up = 0;
  prowl("beavers", p, 16, () => calm, {
    from: 5,
    each: () => {
      if (s.deep === 0) up ||= Math.hypot(s.x - was.x, s.y - was.y);
    },
  });
  assert.ok(up > 4, `${up}`);
});
test("a raccoon goes to a bin and rummages in it with its face to it", () => {
  const bin = { x: 6, y: 3 },
    ground: Range = { ...field, bins: () => [bin] },
    p = pack("raccoons", 1, ground),
    [s] = p.all;
  let seen = 0;
  prowl("raccoons", p, 120, () => calm, {
    ground,
    each: () => {
      if (s.act !== "rummage" || s.pitch < 0.8) return;
      seen += 1;
      assert.ok(Math.hypot(s.x - bin.x, s.y - bin.y) < 0.9);
      assert.ok(Math.cos(Math.atan2(bin.y - s.y, bin.x - s.x) - s.face) > 0.9);
    },
  });
  assert.ok(seen > 60, `${seen}`);
});
test("they run round what is in the way and never through it", () => {
  const ground: Range = { ...field, fits: (x) => x < 12 },
    p = pack("deer", 3, { ...field, fits: (x) => x < 6 });
  assert.ok(Math.abs(escape(ground, { x: 11, y: 0 }, { x: 0, y: 0 }, 40, luckOf(2)).way) > 0.7);
  prowl("deer", p, 12, () => ({ ...calm, x: -20, y: 0, speed: 8 }), {
    ground,
    each: () => {
      for (const s of p.all) assert.ok(s.x < 12.4, `${s.x}`);
    },
  });
});
test("a shot far off sends them running, and nobody is hurt or gone", () => {
  for (const sort of Object.keys(beasts)) {
    const p = pack(sort, 2),
      many = p.all.length;
    prowl(sort, p, DT, () => calm, { loud: beasts[sort].shy.shot * 0.9 });
    assert.ok(p.all.length === many && p.all.every((s) => s.act === "flee" || s.act === "dive"), sort);
  }
});
test("a heron stands alone in the shallows and flies from a slow walker", () => {
  const g = birds.herons,
    home: Home = { of: "herons", name: "b", on: "water", at: [0, 0], r: 6, many: [1, 1] },
    bank: Ground = { ...flat, height: () => -0.24 },
    f = settle(g, home, manyAt(g, home, 7, "today", 0.5), 7, bank, luckOf(5));
  assert.ok(f && f.birds.length === 1);
  const [b] = f.birds;
  for (let t = 0; t < 60; t += DT) steps(g, f, DT, t, away, false, bank, luckOf(3), () => {});
  assert.ok(b.sit < 0.05 && b.aloft, "it stands and does not sit on the water");
  for (let t = 60; t < 61; t += DT)
    steps(g, f, DT, t, { ...away, x: b.x - 10, y: b.y, speed: 1.4 }, false, bank, luckOf(3), () => {});
  assert.equal(b.mood, "fly");
});

test("a bear stands up, looks at him and huffs once, then it walks off; it never comes nearer", () => {
  const p = pack("bears", 1),
    [s] = p.all,
    him = near(s, beasts.bears.shy.flees * 0.8),
    was = Math.hypot(s.x - him.x, s.y - him.y);
  let tall = 0,
    least1 = was;
  const heard = prowl("bears", p, 2.4, () => him, {
    each: () => {
      tall = Math.max(tall, s.pitch);
    },
  });
  assert.ok(tall > 0.8 && Math.cos(Math.atan2(him.y - s.y, him.x - s.x) - s.face) > 0.95, `${tall}`);
  heard.push(
    ...prowl("bears", p, 14, () => him, {
      from: 2.4,
      each: () => {
        least1 = Math.min(least1, Math.hypot(s.x - him.x, s.y - him.y));
        assert.ok(s.act !== "flee");
      },
    }),
  );
  assert.deepEqual(heard, ["huff"]);
  assert.ok(least1 > was - 1 && Math.hypot(s.x - him.x, s.y - him.y) > was + 8, `${least1}`);
});
test("a bear runs from a car, and from him when he follows it", () => {
  const { flees } = beasts.bears.shy,
    car = pack("bears", 1),
    after = pack("bears", 1),
    [a] = car.all,
    [b] = after.all,
    at = near(b, flees * 0.8);
  prowl("bears", car, 0.2, () => ({ ...near(a, flees), speed: 12, rides: "heavy" }));
  assert.equal(a.act, "flee");
  prowl("bears", after, 1, () => at);
  assert.equal(b.act, "huff");
  prowl("bears", after, 0.2, () => near(b, flees * 0.3), { from: 1 });
  assert.equal(b.act, "flee");
});
test("a calf goes with its mother and a bull goes alone", () => {
  let calves = 0;
  for (let seed = 1; seed < 40; seed += 1) {
    const p = settles(
        beasts.moose,
        { of: "moose", name: "a", on: "lawn", at: [0, 0], r: 20, many: [1, 1] },
        1,
        field,
        calm,
        luckOf(seed * 977),
      ),
      [first, calf] = p?.all ?? [];
    assert.ok(
      p &&
        first &&
        (p.all.length === 1 || (first.coat === "moose cow" && calf.mother === first && calf.size < first.size * 0.75)),
    );
    if (!calf) continue;
    calves += 1;
    let far = 0;
    prowl("moose", p, 120, () => calm, {
      each: (t) => {
        if (t > 5) far = Math.max(far, Math.hypot(calf.x - first.x, calf.y - first.y));
      },
    });
    assert.ok(far < 30, `${far}`);
  }
  assert.ok(calves > 4, `${calves}`);
});
test("whoever is away lives nowhere and has no search row, and everybody else has a home", () => {
  for (const { of } of homes)
    if (beasts[of])
      for (let month = 1; month <= 12; month += 1) {
        const looks = inMonth(beasts[of].looks, month);
        assert.ok(looks.length > 0 && looks.every((l) => !absent.has(l.kind)), `${of} in ${month}`);
      }
  for (const [of, { looks }] of Object.entries(beasts))
    assert.equal(
      homes.some((h) => h.of === of),
      looks.some((l) => !absent.has(l.kind)),
      of,
    );
  assert.ok(known.every((r) => !r.wild || !absent.has(r.wild)));
});
test("no bull carries antlers in March", () => {
  assert.ok(
    [...beasts.moose.looks, ...beasts.deer.looks]
      .filter(({ months }) => !months || months.includes(3))
      .every(({ kind }) => found[kind]?.bare),
  );
});
/** The bodies that others made, as they stand: every corner put back in its place by the same sums as in draw.ts. */
const bodies = unpack(new Uint8Array(readFileSync("public/wild/found-1.bin")).buffer),
  standing = (k: number, far: number): { at: number[]; part: number; free: number; z: number }[] => {
    const kind = FOUND[k],
      { neck, tail } = shapes[kind],
      { turns, tail: hangs } = poseOf(kind, "stand"),
      { cells, count } = bodies[k][far];
    return Array.from({ length: count }, (_, v) => {
      const c = cells.subarray(v * 20, v * 20 + 20),
        part = c[7],
        m = part === PART.neck ? curl(neck, turns, c[3]) : part === PART.tail && tail ? curl(tail, hangs, c[3]) : null;
      return {
        at: m
          ? [m.x + c[0] * Math.cos(m.a) - c[1] * Math.sin(m.a), m.y + c[0] * Math.sin(m.a) + c[1] * Math.cos(m.a), c[2]]
          : [...c.slice(0, 3)],
        part,
        free: c[3],
        z: c[2],
      };
    });
  };
test("every kind is made here or found, and a found one keeps to its triangles", () => {
  assert.deepEqual([...LOFTED, ...FOUND].sort(), [...KINDS].sort());
  assert.equal(bodies.length, FOUND.length);
  bodies.forEach(([near, far], k) => {
    assert.ok(near.index.length <= 8000 * 3 && far.index.length <= 900 * 3, FOUND[k]);
    for (const { index, count, cells } of [near, far])
      assert.ok(index.every((v) => v < count) && cells.length === count * 20);
  });
  assert.ok(PELTS.many <= FOUND.length);
});
test("a found body stands on four free legs, both sides alike, and its nose is where the grazing sum has it", () => {
  FOUND.forEach((kind, k) => {
    for (const far of [0, 1]) {
      const all = standing(k, far),
        low = all.filter(({ at }) => at[1] < 0.06),
        {
          hip: [back],
        } = shapes[kind].legs[0],
        {
          hip: [front],
        } = shapes[kind].legs[1],
        mid = (back + front) / 2;
      assert.ok(
        Math.abs(Math.min(...all.map(({ at }) => at[1]))) < 0.03,
        `${kind} stands at ${Math.min(...all.map(({ at }) => at[1]))}`,
      );
      for (const fore of [true, false])
        for (const side of [1, -1]) {
          const foot = low.filter(({ at, z }) => at[0] > mid === fore && z * side > 0);
          assert.ok(
            foot.length > 2 && foot.every(({ part, free }) => part === PART.leg && free < 0.01),
            `${kind}: a foot that does not step`,
          );
        }
      const { turns, pitch } = poseOf(kind, "stand"),
        tip = tipOf(kind, turns, pitch),
        off = Math.min(...all.map(({ at }) => Math.hypot(at[0] - tip.x, at[1] - tip.y)));
      assert.ok(
        off < (far ? 0.12 : 0.02) && Math.max(...all.map(({ at }) => at[0])) < tip.x + 0.02,
        `${kind}: the nose is ${off.toFixed(3)} m off`,
      );
    }
  });
});
test("nothing of a found body tears when it steps or grazes: where a leg or a neck begins it is still body", () => {
  FOUND.forEach((kind, k) => {
    const { cells, index } = bodies[k][0],
      all = standing(k, 0);
    for (let t = 0; t < index.length; t += 3)
      for (const j of [0, 1, 2]) {
        const a = index[t + j],
          b = index[t + ((j + 1) % 3)],
          [p, q] = [all[a], all[b]];
        if (p.part === q.part) continue;
        const own = (c: number): number =>
            cells[c * 20 + 7] === PART.leg
              ? 1 - cells[c * 20 + 3]
              : cells[c * 20 + 7] === PART.body
                ? 0
                : cells[c * 20 + 3],
          long = Math.hypot(...p.at.map((v, n) => v - q.at[n]));
        assert.ok(
          Math.min(own(a), own(b)) < 0.35 + long,
          `${kind}: ${p.part} ${own(a).toFixed(2)} beside ${q.part} ${own(b).toFixed(2)}`,
        );
      }
  });
});
test("a packed body comes back as it was", () => {
  const net = { cells: Float32Array.from({ length: 60 }, (_, n) => (n - 30) / 10), index: [0, 1, 2] },
    [[a]] = unpack(packed([net, net]).buffer as ArrayBuffer, 1);
  assert.equal(a.count, 3);
  assert.deepEqual(a.index, net.index);
  assert.ok(a.cells.every((v, n) => Math.abs(v - net.cells[n]) < 1e-4));
});

/** A meadow with a tree right before him, and a wood on one side. */
const meadow = (at: { x: number; y: number }, look: number): View & Range => {
  const trees = [
    [12, 0],
    [14, 1],
    [20, 9],
    [24, 11],
    [28, 12],
    [30, 9],
  ].map(([d, off]) => ({
    x: at.x + Math.cos(look) * d - Math.sin(look) * off,
    y: at.y + Math.sin(look) * d + Math.cos(look) * off,
    r: 0.28,
  }));
  return {
    posts: (x, y, room) => trees.filter((p) => Math.abs(p.x - x) < room && Math.abs(p.y - y) < room),
    solid: () => false,
    height: () => 0,
    fits: (x, y) => trees.every((p) => Math.hypot(p.x - x, p.y - y) > 1.5),
    bins: () => [],
  };
};
const lookout = (of: string) => {
  const place = lookouts.find((l) => l.of === of);
  assert.ok(place, of);
  return {
    place,
    look: Math.atan2(place.see.y - place.at.y, place.see.x - place.at.x),
    home: homes
      .filter((h) => h.of === of)
      .sort(
        (a, b) =>
          Math.hypot(a.at[0] - place.see.x, a.at[1] - place.see.y) -
          Math.hypot(b.at[0] - place.see.x, b.at[1] - place.see.y),
      )[0],
  };
};
test("whoever comes by the search sees them 25 to 35 m before him, with no tree between, looking at him", () => {
  assert.deepEqual(lookouts.map((l) => l.of).sort(), ["deer", "elk", "moose"]);
  for (const { of } of lookouts)
    for (let seed = 1; seed <= 30; seed += 1) {
      const { place, look, home } = lookout(of),
        field = meadow(place.at, look),
        h = beasts[of],
        p = meets(h, home, place, manyAt(h, home, 9, "today", 1), field, field, [], 5, luckOf(seed * 977));
      assert.ok(p && p.all.length >= Math.min(2, home.many[1]), `${of} ${seed}`);
      assert.ok(inView(p, place, field));
      for (const s of p.all) {
        const far = Math.hypot(s.x - place.at.x, s.y - place.at.y),
          off = Math.atan2(s.y - place.at.y, s.x - place.at.x) - look;
        assert.ok(
          far >= 25 &&
            far <= 35 &&
            far > h.shy.flees &&
            Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.9 &&
            clearTo(field, place.at, s) >= 2.2,
          `${of} at ${far.toFixed(1)}`,
        );
        assert.equal(s.act, "look");
        assert.ok(
          Math.abs(s.yaw) < 1.3 &&
            Math.abs(Math.cos(s.face - s.yaw) - Math.cos(Math.atan2(place.at.y - s.y, place.at.x - s.x))) < 1e-6,
        );
        for (const q of p.all)
          assert.ok(
            q === s || Math.abs(Math.sin(Math.atan2(q.y - place.at.y, q.x - place.at.x) - look - off)) * far > 0.3,
            `${of} hides another`,
          );
      }
    }
});
test("they stay when he only stands there, and run when he comes nearer than they like", () => {
  for (const { of } of lookouts) {
    const { place, look, home } = lookout(of),
      field = meadow(place.at, look),
      h = beasts[of],
      p = meets(h, home, place, home.many[1], field, field, [], 0, luckOf(4321));
    assert.ok(p);
    const stands: Him = { ...place.at, far: 0, speed: 0, rides: false, lift: 0 },
      nearest = (): Animal =>
        p.all.reduce((a, s) =>
          Math.hypot(s.x - place.at.x, s.y - place.at.y) < Math.hypot(a.x - place.at.x, a.y - place.at.y) ? s : a,
        );
    prowl(of, p, 20, () => stands, {
      ground: field,
      each: () => {
        for (const s of p.all) assert.ok(s.act !== "flee", of);
      },
    });
    const s = nearest(),
      a = Math.atan2(place.at.y - s.y, place.at.x - s.x);
    prowl(
      of,
      p,
      0.2,
      () => ({
        ...stands,
        x: s.x + Math.cos(a) * h.shy.flees * 0.9,
        y: s.y + Math.sin(a) * h.shy.flees * 0.9,
        speed: 1.4,
      }),
      { ground: field, from: 20 },
    );
    assert.ok(
      p.all.some((q) => q.act === "flee"),
      of,
    );
  }
});
test("only the map brings him to them: on the way in they are set down, on foot and on the way out not", () => {
  const { at } = lookouts[0],
    from = (d: number): { x: number; y: number } => ({ x: at.x + d, y: at.y });
  let v: Visit | null = null;
  for (const d of [300, 90]) {
    v = visiting(v, from(d), true, 0);
    assert.equal(v, null);
  }
  v = visiting(v, from(70), true, 1);
  assert.equal(v?.nears, false);
  v = visiting(v, from(40), true, 1.1);
  assert.ok(v?.nears && v.landed === null);
  v = visiting(v, from(2), false, 2);
  assert.equal(v?.landed, 2);
  v = visiting(v, from(5), false, 9);
  assert.equal(v?.landed, 2);
  assert.equal(visiting(v, from(20), false, 10), null);
  let out = visiting(v, from(3), true, 11);
  for (const d of [10, 40, 70]) {
    out = visiting(out, from(d), true, 12);
    assert.equal(out?.nears, false);
  }
  assert.equal(visiting(null, from(3), false, 1), null);
});
test("outside their hours he hears when they come out, and at that hour they are there", () => {
  assert.equal(comesAt(beasts.deer, 14), 17);
  for (const { of } of lookouts) {
    const from = comesAt(beasts[of], 12);
    assert.ok(from !== null && comesAt(beasts[of], from) === null, of);
  }
  assert.equal(comesAt(beasts.elk, 19), null);
});
