import assert from "node:assert/strict";
import { test } from "node:test";
import { crafts } from "../planes/run.ts";
import { type Duel, begun, fights, type Presses, type Told, warns } from "./duel.ts";
import { apart, beside, fight, free, type Him, nose, quiet } from "./fight.ts";

const DT = 1 / 60,
  /** What the fighter can, see planes/run.json. */ TURN = crafts.fighter.air.turn,
  NOTHING: Presses = { cannon: false, missile: false, flares: false },
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
interface Seen {
  t: number;
  duel: Duel;
  him: Him;
  told: Told[];
}
/** He flies as `hands` says: how hard he turns to the left or right, his nose up or down, his speed and his buttons. */
const flown = (
  seconds: number,
  hands: (
    t: number,
    d: Duel,
    him: Him,
  ) => Partial<Presses> & { turn?: number; pitch?: number; v?: number; act?: Him["act"] },
  { may = true, fast = 210 } = {},
): Seen[] => {
  let him: Him = { x: 9000, y: -9000, z: 700, face: 0.6, pitch: 0, v: fast, turns: 0, yaw: 0, act: null },
    duel = begun(him, 0);
  const all: Seen[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const { turn = 0, pitch = 0, v = fast, act = null, ...press } = hands(t, duel, him),
      nx = nose(him.face, him.pitch);
    him = {
      ...him,
      yaw: turn * TURN,
      face: wrap(him.face + turn * TURN * DT),
      pitch: him.pitch + clamp(pitch - him.pitch, -DT, DT),
      v: him.v + clamp(v - him.v, -95 * DT, 40 * DT),
      turns: Math.abs(turn),
      act,
      x: him.x + nx.x * him.v * DT,
      y: him.y + nx.y * him.v * DT,
      z: him.z + nx.z * him.v * DT,
    };
    const next = fights(duel, him, { ...NOTHING, ...press }, { t, dt: DT, may, floor: () => 400 });
    duel = next.now;
    all.push({ t, duel, him, told: next.told });
  }
  return all;
};
const times = (all: Seen[], what: Told["what"]): number[] =>
    all.filter((s) => s.told.some((e) => e.what === what)).map((s) => s.t),
  sent = (all: Seen[], mine: boolean): number =>
    all.filter((s) => s.told.some((e) => e.what === "launched" && e.missile.mine === mine)).length;
/** He turns his nose to the one he sees best, as somebody does who plays. */
const chases = (_: number, d: Duel, him: Him): { turn: number; pitch: number } => {
  const w = nose(him.face, him.pitch),
    f = [...d.foes].sort((a, b) => beside(him, w, a) - beside(him, w, b))[0];
  return f
    ? {
        turn: clamp(-wrap(him.face - Math.atan2(f.y - him.y, f.x - him.x)) * 3, -1, 1),
        pitch: Math.atan2(f.z - him.z, Math.hypot(f.x - him.x, f.y - him.y)),
      }
    : { turn: 0, pitch: 0 };
};

for (const fast of [210, 470])
  test(`whoever does nothing is hit, but has time to see it coming, at ${fast} m/s`, () => {
    const all = flown(70, () => ({}), { fast }),
      fired = times(all, "launched"),
      hits = times(all, "hit");
    assert.ok(hits.length >= 2, `${hits.length} hits, ${fired.length} missiles`);
    assert.ok(
      fired[0] > 5 && hits[0] - fired[0] > 2.5,
      `sent at ${fired[0].toFixed(1)}, there at ${hits[0].toFixed(1)}`,
    );
  });
for (const fast of [210, 470])
  test(`flares in time save him every time, and too early they do not, at ${fast} m/s`, () => {
    const good = flown(
        70,
        (_, d, him) => ({ flares: d.flares.length === 0 && (warns(d, him)?.far ?? Infinity) < 500 }),
        { fast },
      ),
      early = flown(
        70,
        (_, d, him) => ({ flares: d.flares.length === 0 && (warns(d, him)?.far ?? 0) > fight.flares.far + 20 }),
        { fast },
      );
    assert.ok(sent(good, false) >= 3, `${sent(good, false)}`);
    assert.equal(times(good, "hit").length, 0);
    assert.ok(times(early, "threw").length === 0 || times(early, "hit").length > 0);
  });
for (const fast of [210, 470])
  test(`a hard turn or a roll at the right moment shakes it off, at ${fast} m/s`, () => {
    const near = (d: Duel, him: Him): boolean => (warns(d, him)?.far ?? Infinity) < fight.escape.far;
    for (const all of [
      flown(60, (_, d, him) => ({ turn: near(d, him) ? 1 : 0 }), { fast }),
      flown(60, (_, d, him) => ({ act: near(d, him) ? "roll" : null }), { fast }),
    ]) {
      assert.ok(sent(all, false) >= 2);
      assert.equal(times(all, "hit").length, 0);
      assert.ok(times(all, "shook").length >= 2);
    }
  });
for (const fast of [210, 470])
  test(`whoever goes after them has a lock soon, and four missiles bring both down, at ${fast} m/s`, () => {
    const all = flown(
        90,
        (t, d, him) => ({
          ...chases(t, d, him),
          missile: d.lock.on && !d.missiles.some((m) => m.mine),
          flares: d.flares.length === 0 && (warns(d, him)?.far ?? Infinity) < 600,
        }),
        { fast },
      ),
      lock = all.find((s) => s.duel.lock.on),
      down = times(all, "downed").slice(0, 2);
    assert.ok(lock && lock.t < 30, `first lock at ${lock?.t}`);
    const used = sent(
      all.filter((s) => s.t <= down[1]),
      true,
    );
    assert.ok(down.length === 2 && used <= 5, `${down.length} down with ${used}, ${down}`);
  });
for (const fast of [210, 470])
  test(`the cannon does it as well, close by, at ${fast} m/s`, () => {
    const all = flown(
      120,
      (t, d, him) => ({
        ...chases(t, d, him),
        cannon: true,
        flares: d.flares.length === 0 && (warns(d, him)?.far ?? Infinity) < 600,
      }),
      { fast },
    );
    assert.ok(times(all, "downed").length >= 1);
  });
for (const fast of [210, 470])
  test(`who brakes has the one behind him before his nose, long enough for a lock, at ${fast} m/s`, () => {
    let at = 0;
    const all = flown(
      60,
      (t, d, him) => {
        const behind = d.foes.find((f) => f.role === "hunts" && apart(f, him) < 650);
        if (!at && t > 8 && behind) at = t;
        const s = at ? t - at : -1;
        return s >= 0 && s < 2.8 ? { v: 60, act: "brake" } : {};
      },
      { fast },
    );
    const passes = all.filter((s) => at && s.t > at && s.t < at + 10 && s.duel.lock.on);
    assert.ok(at > 0, "nobody was close behind him");
    assert.ok(passes.length * DT > 2, `${(passes.length * DT).toFixed(1)} s`);
  });
for (const fast of [210, 470])
  test(`nobody flies into him or into the ground, however he flies, at ${fast} m/s`, () => {
    for (const hands of [
      () => ({}),
      chases,
      (t: number) => ({ turn: Math.sin(t * 0.4) > 0 ? 1 : -1 }),
      (t: number) => ({ v: t % 12 < 3 ? 60 : fast, act: t % 12 < 3 ? ("brake" as const) : null }),
    ])
      for (const s of flown(80, hands, { fast }))
        for (const f of s.duel.foes)
          assert.ok(
            apart(f, s.him) > 11 && f.z > 330,
            `${apart(f, s.him).toFixed(0)} m, ${f.z.toFixed(0)} up at ${s.t.toFixed(1)} s, ${f.role}`,
          );
  });
for (const fast of [210, 470])
  test(`whether he goes straight or after them, there is somebody before him most of the time, at ${fast} m/s`, () => {
    for (const [name, hands] of Object.entries({ straight: () => ({}), chases })) {
      const all = flown(90, hands, { fast }).filter((s) => s.t > 25),
        good =
          all.filter((s) => {
            const w = nose(s.him.face, s.him.pitch);
            return s.duel.foes.some((f) => beside(s.him, w, f) < 0.45 && apart(f, s.him) < 1500);
          }).length / all.length;
      assert.ok(good > 0.5, `${name}: ${Math.round(good * 100)} %`);
    }
  });
test("turning round and round all the time is no way out", () => {
  const all = flown(90, () => ({ turn: 1 }), { fast: 470 });
  assert.ok(sent(all, false) < 2 || times(all, "hit").length > 0, `${sent(all, false)} sent`);
});
const plays = (t: number, d: Duel, him: Him): Partial<Presses> & { turn: number; pitch: number } => {
  const at = warns(d, him)?.far ?? Infinity;
  return {
    ...chases(t, d, him),
    missile: d.lock.on && !d.missiles.some((m) => m.mine),
    flares: d.flares.length === 0 && at < 500,
  };
};
for (const fast of [210, 470])
  test(`two, three and four of them come, with quiet between, and then they give up, at ${fast} m/s`, () => {
    const all = flown(420, plays, { fast }),
      waves = times(all, "wave"),
      rests = times(all, "rests"),
      won = times(all, "won"),
      down = times(all, "downed"),
      late = all.flatMap((s) => s.told.filter((e) => e.what === "downed")).length;
    assert.deepEqual(
      [waves.length, rests.length, won.length, late],
      [2, 2, 1, fight.waves.reduce((n, w) => n + w.planes, 0)],
      `${down.map(Math.round)}`,
    );
    waves.forEach((at, k) => assert.ok(Math.abs(at - rests[k] - fight.rests) < 0.1));
    assert.ok(won[0] < 330, `it takes ${Math.round(won[0])} s`);
    assert.ok(all.filter((s) => s.t > won[0] + 1).every((s) => s.duel.foes.length === 0));
  });
test("only one of the third wave brakes when he has it locked, and then it is behind him", () => {
  const all = flown(420, (t, d, him) => ({ ...plays(t, d, him), ...(d.waves.n === 2 && { missile: false }) }), {
      fast: 300,
    }),
    first = all.find((s) => s.duel.foes.some((f) => f.role === "brakes"));
  assert.ok(first && first.duel.waves.n === 2, `in wave ${(first?.duel.waves.n ?? -1) + 1}`);
  const id = first.duel.foes.find((f) => f.role === "brakes")?.id,
    after = all.find((s) => s.t > first.t + fight.foe.brakes + 1)?.duel.foes.find((f) => f.id === id);
  assert.ok(!after || after.role !== "runs", after?.role);
});
test("where nobody may shoot nobody does, and what flies already loses him", () => {
  const all = flown(60, () => ({ cannon: true, missile: true }), { may: false });
  assert.ok(all.every((s) => !s.told.some((e) => e.what === "launched" || e.what === "shot" || e.what === "hit")));
  assert.ok(
    !free({ x: -52, y: 387 }, 900) && !free({ x: 9000, y: -9000 }, fight.low - 1) && free({ x: 9000, y: -9000 }, 700),
  );
  for (const [x, y] of quiet) assert.ok(!free({ x: x + 120, y }, 900));
});
test("missiles and flares come back one by one, and never more than he can carry", () => {
  const all = flown(60, (t) => ({ flares: t < 3 }));
  assert.equal(Math.min(...all.map((s) => s.duel.flare.now)), 0);
  assert.equal(
    all[all.length - 1].duel.flare.now,
    Math.min(fight.flares.many, Math.floor((60 - 0.1) / fight.flares.back)),
  );
});
