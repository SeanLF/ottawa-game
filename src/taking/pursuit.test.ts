import assert from "node:assert/strict";
import { test } from "node:test";
import { net, route } from "../player/route.ts";
import { sees } from "./chase.ts";
import { flees, town } from "./chased.ts";
import { onward, wayTo } from "./lanes.ts";
import { paceOf } from "./pilot.ts";
import { begun, blow, type City, due, type Facts, type Him, nearest, next, open, pursued, rules } from "./pursuit.ts";

const seeded = (n: number): (() => number) => {
  let a = n * 7919 + 13;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
};
const { lanes, solid } = town(),
  AWAY = { ...rules, near: { ...rules.near, places: [] } };
const him = (more: Partial<Him> = {}): Him => ({
  x: 470,
  y: 718.3,
  z: 0,
  face: 0,
  dx: 1,
  dy: 0,
  vx: 0,
  vy: 0,
  v: 0,
  speed: 0,
  front: 2.4,
  rear: -2.3,
  wide: 1.9,
  sits: "car",
  heavy: 1600,
  gone: false,
  calm: false,
  seen: 1,
  ...more,
});
const facts = (more: Partial<Facts> = {}): Facts => ({
  leaves: 3,
  known: true,
  sees: true,
  far: 15,
  speed: 15,
  sits: "car",
  calm: false,
  meets: false,
  rests: true,
  ramming: 0,
  blocks: false,
  past: false,
  broken: false,
  ...more,
});
/** Lets them come for somebody who does what `moves` says. */
const watch = (
  who: Him,
  leaves: number,
  seconds: number,
  people: () => { x: number; y: number }[] = () => [],
  each: (t: number, chase: ReturnType<typeof begun>, out: ReturnType<typeof pursued>) => void = () => {},
  moves: (t: number, dt: number) => void = () => {},
) => {
  const chase = begun(),
    dt = 1 / 60,
    toss = seeded(5);
  const city: City = {
    lanes,
    solid,
    things: (car) =>
      chase.cars
        .filter((c) => c !== car)
        .map((c) => ({
          ...c.size,
          x: c.x,
          y: c.y,
          z: 0,
          dx: Math.cos(c.m.face),
          dy: Math.sin(c.m.face),
          v: paceOf(c.m),
        })),
    people,
    sees: (a, b, far) => sees(a, b, far, solid),
    inView: (p) => sees(who, p, 300, solid),
    enters: () => true,
    leaves: () => {},
  };
  for (let t = dt; t < seconds; t += dt) {
    moves(t, dt);
    each(t, chase, pursued(chase, who, city, { leaves, also: false, t, dt, toss }, AWAY));
  }
  return chase;
};
/** How far a car's body is from a place. */
const gap = (
  c: { x: number; y: number; m: { face: number }; size: { front: number; rear: number; wide: number } },
  p: { x: number; y: number },
): number => {
  const dx = p.x - c.x,
    dy = p.y - c.y,
    co = Math.cos(c.m.face),
    s = Math.sin(c.m.face),
    a = dx * co + dy * s,
    l = Math.abs(dy * co - dx * s);
  return Math.hypot(Math.max(0, a - c.size.front, c.size.rear - a), Math.max(0, l - c.size.wide / 2));
};

test("one leaf brings no car, and each leaf more brings more of them, sooner", () => {
  const { drives } = rules.comes,
    first = (leaves: number): number => rules.response[leaves - 1].after - drives;
  assert.deepEqual(due(1, 0, 999, 1), rules.response[0]);
  assert.equal(due(2, 0, first(2) - 0.1, 1).cars, 0);
  assert.equal(due(2, 0, first(2), 1).cars, 1);
  assert.equal(due(4, 0, 60, 1).blocks, 2);
  for (let k = 1; k < 4; k += 1) {
    assert.ok(rules.response[k + 1].cars > rules.response[k].cars);
    assert.ok(rules.response[k + 1].after < rules.response[k].after);
  }
});
test("the car that is after him already does not wait for the next leaf", () => {
  assert.equal(due(3, 2, 0, 1).cars, 1);
  assert.equal(due(1, 3, 0, 1).cars, 0);
});
test("near the Hill the Mounties come, and sooner", () => {
  assert.deepEqual(nearest({ x: -100, y: 300 }), { livery: "rcmp", sooner: rules.near.share });
  assert.deepEqual(nearest({ x: -100, y: -900 }), { livery: "ops", sooner: 1 });
});
test("what a police car does next", () => {
  assert.equal(next("comes", facts()), "rams");
  assert.equal(next("chases", facts({ ramming: rules.ram.cars })), "chases");
  assert.equal(next("chases", facts({ calm: true })), "chases", "nobody pushes near the War Memorial");
  assert.equal(next("chases", facts({ meets: true })), "chases", "nobody drives into him head on");
  assert.equal(next("rams", facts({ speed: 1 })), "boxes");
  assert.equal(next("chases", facts({ known: false, sees: false })), "searches");
  assert.equal(next("searches", facts()), "rams");
  assert.equal(next("rams", facts({ leaves: 0 })), "leaves");
  assert.equal(next("comes", facts({ blocks: true })), "blocks");
  assert.equal(next("chases", facts({ broken: true, leaves: 0 })), "broken");
  for (const sits of ["foot", "light"] as const)
    for (const was of ["comes", "chases", "rams", "boxes", "beside"] as const)
      for (const speed of [0, 3, 12])
        assert.ok(!["rams", "boxes"].includes(next(was, facts({ sits, speed }))), "nobody without a car is pushed");
});
test("a push at his rear turns him, and a bus hardly feels it", () => {
  const side = { x: 0, y: 1 },
    car = blow(4, side, -2, him()),
    middle = blow(4, side, 0, him()),
    bus = blow(4, side, -2, him({ heavy: 12000 }));
  assert.ok(car.his.y > 1.5 && car.spin < -0.8);
  assert.equal(Math.abs(middle.spin), 0);
  assert.equal(bus.his.y, 0);
  assert.ok(blow(-3, side, -2, him()).his.y === 0, "going apart is no blow");
});
test("he on foot: they stop beside him, an officer gets out, and no car ever touches him", () => {
  for (const sits of ["foot", "light"] as const) {
    const who = him({ sits, front: 0.3, rear: -0.3, wide: 0.6, heavy: 80 }),
      out: number[] = [];
    let least = Infinity,
      runs = 0;
    watch(
      who,
      3,
      60,
      () => [],
      (t, chase, now) => {
        if (now.gets.length) out.push(t);
        assert.equal(now.shoves.length, 0);
        for (const c of chase.cars) if (Math.abs(paceOf(c.m)) > 0.3) least = Math.min(least, gap(c, who));
      },
      (t, dt) => {
        const v = sits === "light" && t > 25 ? 7 : 0;
        if (who.x > 1100) return;
        runs += v * dt;
        who.vx = who.v = who.speed = v;
        who.x += v * dt;
      },
    );
    assert.ok(out.length > 0 && out[0] < 30, `${sits}: an officer after ${out[0]} s`);
    assert.ok(least > 0.25, `${sits}: ${least.toFixed(2)} m`);
  }
});
test("whoever stands or walks in the street is not touched, however fast they come", () => {
  const people = Array.from({ length: 60 }, (_, k) => ({
      x: 380 + ((k * 37) % 200),
      y: 712 + ((k * 13) % 14),
      v: k % 3 ? 0 : 1.3,
    })),
    who = him();
  let cars: ReturnType<typeof begun>["cars"] = [];
  let least = Infinity;
  watch(
    who,
    5,
    60,
    () => people,
    (_, chase) => {
      cars = chase.cars;
      for (const p of people) {
        for (const c of chase.cars) if (Math.abs(paceOf(c.m)) > 0.3) least = Math.min(least, gap(c, p));
      }
    },
    (_, dt) => {
      for (const p of people) {
        if (p.y > 726) p.v = -1.3;
        else if (p.y < 712) p.v = 1.3;
        if (!cars.some((c) => gap(c, p) < 1.5)) p.y += p.v * dt;
      }
    },
  );
  assert.ok(least > 0.05, `${least.toFixed(2)} m`);
});
test("he stands with a police car beside him: an arrest after some seconds, and none when he drives on", () => {
  const who = him();
  let held: number | null = null,
    near = 0;
  watch(
    who,
    3,
    60,
    () => [],
    (t, _, out) => {
      if (out.held !== null && held === null) {
        held = out.held;
        near = t;
      }
    },
  );
  assert.ok(held !== null && near - held >= rules.box.holds - 0.1, `${held} ${near}`);
  const on = him();
  let ever = false;
  watch(
    on,
    3,
    40,
    () => [],
    (_, __, out) => {
      ever ||= out.held !== null;
    },
    (t, dt) => {
      const v = 12;
      if (on.x > 1100) return;
      Object.assign(on, { vx: v, v, speed: v });
      on.x += v * dt;
    },
  );
  assert.equal(ever, false);
});
test("when it is over they drive off, and none of them stays", () => {
  const who = him(),
    chase = begun(),
    city: City = {
      lanes,
      solid,
      things: () => [],
      people: () => [],
      sees: (a, b, far) => sees(a, b, far, solid),
      inView: (p) => sees(who, p, 300, solid),
      enters: () => true,
      leaves: () => {},
    },
    toss = seeded(3);
  for (let t = 0; t < 30; t += 1 / 60) pursued(chase, who, city, { leaves: 4, also: true, t, dt: 1 / 60, toss }, AWAY);
  assert.ok(chase.cars.length > 1);
  for (let t = 30; t < 90; t += 1 / 60)
    pursued(chase, who, city, { leaves: 0, also: false, t, dt: 1 / 60, toss }, AWAY);
  assert.equal(chase.cars.length, 0);
});
test("a chase through the town: they find him, and there are never more cars than the leaves ask for", () => {
  let most = 0;
  const all = [1, 2, 3, 4, 5].map((n) =>
    flees(3, { turns: 2, care: 0.9, top: 26 }, 120, seeded(n), undefined, ({ chase }) => {
      most = Math.max(most, chase.cars.filter((c) => c.does !== "broken" && c.does !== "leaves").length);
    }),
  );
  assert.ok(all.filter((a) => a.met !== null).length >= 4);
  assert.ok(most <= rules.response[2].cars, `${most}`);
});
test("a lane is only driven in its own direction, and joined where nothing stands between", () => {
  const one = net(
    [
      [3, 0, 1, 0, 0, 0, 400, 0],
      [3, 1, 2, 0, 400, 0, 400, 400],
      [3, 2, 3, 0, 400, 400, 0, 400],
      [3, 3, 0, 0, 0, 400, 0, 0],
    ],
    { edges: [], meets: [], near: new Map(), lanes: true },
  );
  const back = route(one, { x: 230, y: 0 }, { x: 170, y: 0 }) as number[];
  assert.ok(
    back.some((v, k) => k % 2 === 1 && v === 400),
    "round the block, not against the lane",
  );
  const from = { x: 470, y: 718.3, face: 0 },
    way = wayTo(lanes, from, { x: 640, y: 840 }, (a, b) => open(a, b, solid));
  assert.ok(way && way.slice(6, -3).every((p) => !solid(p.x, p.y)));
  const far = onward(lanes, from, 200);
  assert.ok(far && Math.abs(far.x - 670) < 1 && Math.abs(far.y - 718.3) < 0.1);
});
