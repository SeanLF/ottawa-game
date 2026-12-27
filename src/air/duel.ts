import { FREE, full, type Lock, locks, refills, type Stock, uses } from "../games/shared/lock.ts";
import { first, type Waves, waves } from "../games/shared/waves.ts";
import {
  apart,
  beside,
  burns,
  comes,
  fight,
  flies,
  type Flare,
  type Foe,
  type Him,
  homes,
  launched,
  lured,
  type Missile,
  nose,
  open,
  type Point,
  roles,
  shaken,
  struck,
  thrown,
} from "./fight.ts";

/** The whole fight of this moment, without anything that is drawn or heard. */
export interface Duel {
  waves: Waves;
  foes: readonly Foe[];
  missiles: readonly Missile[];
  flares: readonly Flare[];
  lock: Lock;
  missile: Stock;
  flare: Stock /** When he, and when they last sent one off, and when his cannon last fired. */;
  sent: number;
  theirs: number;
  shot: number;
  next: number /** How he has turned lately: they fly by that and not by every flick of the stick. */;
  yaw: number;
}
export interface Presses {
  cannon: boolean;
  missile: boolean;
  flares: boolean;
}
export type Told =
  | { what: "shot"; at: Foe | null }
  | { what: "launched"; missile: Missile }
  | { what: "none" }
  | { what: "threw" }
  | { what: "shook" }
  | { what: "hit" | "ends"; missile: Missile }
  | { what: "downed"; foe: Foe }
  | { what: "wave" | "rests" | "won" };
const ID = 100;
export const begun = (him: Him, t: number): Duel => ({
  waves: first(t),
  foes: joined(him, 0, 1, t),
  missiles: [],
  flares: [],
  lock: FREE,
  missile: full(fight.missile),
  flare: full(fight.flares),
  sent: -9,
  theirs: t,
  shot: -9,
  next: ID,
  yaw: him.yaw,
});
const joined = (him: Him, wave: number, id: number, t: number): Foe[] => {
  const { planes, aces } = fight.waves[wave];
  return Array.from({ length: planes }, (_, k) => comes(him, k, planes, id + k, t, k < aces));
};
const heads = (p: { v: number; face: number; pitch: number }): { vx: number; vy: number; vz: number } => {
  const w = nose(p.face, p.pitch);
  return { vx: w.x * p.v, vy: w.y * p.v, vz: w.z * p.v };
};
/** The next moment. `may`: whether anybody may shoot here; `floor`: how low they fly there, from the sea up; `ground`: what is under a missile there, over which it blows itself up. */
export const fights = (
  d: Duel,
  him: Him,
  press: Presses,
  { t, dt, may, floor }: { t: number; dt: number; may: boolean; floor: (x: number, y: number) => number },
): { now: Duel; told: Told[] } => {
  const told: Told[] = [],
    yaw = d.yaw + (him.yaw - d.yaw) * (1 - Math.exp(-fight.foe.minds * dt)),
    row = fight.waves[d.waves.n],
    way = nose(him.face, him.pitch),
    waved = waves(d.waves, d.foes.length, t, { many: fight.waves.length, rests: fight.rests });
  let { next, sent, theirs, shot } = d,
    missile = refills(d.missile, dt, fight.missile),
    flare = refills(d.flare, dt, fight.flares),
    foes = [...d.foes],
    missiles = [...d.missiles],
    flares = d.flares.filter((f) => t - f.born < fight.flares.lasts).map((f) => burns(f, dt));
  if (waved.now.phase !== d.waves.phase)
    told.push({ what: waved.now.phase === "won" ? "won" : waved.now.phase === "rest" ? "rests" : "wave" });
  if (waved.comes) {
    foes = joined(him, waved.now.n, next, t);
    next += foes.length;
    theirs = t;
  }
  /** His lock, his cannon and his missiles. Where nobody may shoot he keeps the lock and waits. */
  const lock = locks(
    d.lock,
    foes.map((f) => ({ id: f.id, off: beside(him, way, f), far: apart(him, f) })),
    dt,
    fight.lock,
  );
  if (press.missile && t - sent > fight.missile.again) {
    const left = may && lock.on && lock.id !== null ? uses(missile) : null;
    if (left && lock.id !== null) {
      missile = left;
      const m = launched(him, next, { foe: lock.id }, t);
      next += 1;
      sent = t;
      missiles.push(m);
      told.push({ what: "launched", missile: m });
    } else told.push({ what: "none" });
  }
  if (press.cannon && may && t - shot >= fight.cannon.each) {
    shot = t;
    const at = struck(him, foes);
    told.push({ what: "shot", at });
    if (at) foes = foes.map((f) => (f.id === at.id ? { ...f, hp: f.hp - fight.cannon.hurts } : f));
  }
  if (press.flares) {
    const left = uses(flare);
    if (left) {
      flare = left;
      const out = thrown(him, next, t);
      next += out.length;
      flares = [...flares, ...out];
      missiles = missiles.map((m) => lured(m, him, out));
      told.push({ what: "threw" });
    }
  }
  /** They fly, and send theirs, one at a time and never two at once. */
  const calm = t - theirs > row.each && !missiles.some((m) => m.at === "him"),
    wants = roles(foes, row.hunt, t);
  foes = wants.map((f) => {
    const { foe, fires } = flies(
      f,
      { ...him, yaw },
      {
        t,
        dt,
        locked: lock.on && lock.id === f.id,
        floor: floor(f.x, f.y),
        may: may && calm && theirs !== t,
        others: wants,
      },
    );
    if (fires) {
      const m = { ...launched(foe, next, "him", t), early: him.turns >= fight.escape.turns ? fight.escape.holds : 0 };
      next += 1;
      theirs = t;
      missiles.push(m);
      told.push({ what: "launched", missile: m });
    }
    return foe;
  });
  const goes = heads(him),
    hit = new Set<number>(),
    flying: Missile[] = [];
  for (const was of missiles) {
    const mine = was.mine,
      kind = mine ? fight.missile : fight.theirs,
      own = { ...kind, speed: Math.max(kind.least, him.v + kind.faster) };
    let m = mine ? was : shaken(was, him, dt);
    if (!mine && was.at === "him" && m.at === null) told.push({ what: "shook" });
    if (!may && m.at === "him") m = { ...m, at: null };
    const { at } = m,
      foe = at !== null && typeof at === "object" && "foe" in at ? (foes.find((f) => f.id === at.foe) ?? null) : null,
      light =
        at !== null && typeof at === "object" && "flare" in at ? (flares.find((f) => f.id === at.flare) ?? null) : null,
      target: (Point & { vx: number; vy: number; vz: number }) | null =
        at === "him" ? { ...him, ...goes } : foe ? { ...foe, ...heads(foe) } : light;
    /** Some of them throw flares as well, just in time. */
    if (foe && apart(m, foe) < 260 && Math.abs(Math.sin(m.id * 12.9898) * 43758.5453) % 1 < row.dodges) {
      const out = thrown({ ...foe, turns: 0, yaw: 0, act: null }, next, t);
      next += out.length;
      flares = [...flares, ...out];
      m = { ...m, at: { flare: out[0].id } };
    }
    const flown = homes({ ...m, at: target ? m.at : null }, target, own, dt),
      after = flown.missile;
    if (flown.hit && at === "him") {
      told.push({ what: "hit", missile: after });
      continue;
    }
    if (flown.hit && foe) {
      hit.add(foe.id);
      continue;
    }
    if (
      flown.hit ||
      t - m.born > own.lasts ||
      (after.at === null && t - m.born > own.lasts * 0.6) ||
      after.z < floor(after.x, after.y) - fight.foe.floor + 90 ||
      !open(after)
    ) {
      told.push({ what: "ends", missile: after });
      continue;
    }
    if (was.at === "him" && after.at === null && m.at === "him") told.push({ what: "shook" });
    flying.push(after);
  }
  const down = foes.filter((f) => hit.has(f.id) || f.hp <= 0);
  for (const foe of down) told.push({ what: "downed", foe });
  return {
    now: {
      waves: waved.now,
      foes: foes.filter((f) => !down.includes(f)),
      missiles: flying,
      flares,
      lock: down.some((f) => f.id === lock.id) ? FREE : lock,
      missile,
      flare,
      sent,
      theirs,
      shot,
      next,
      yaw,
    },
    told,
  };
};
/** The nearest one that is after him, in metres, and whether flares help now. */
export const warns = (d: Duel, him: Him): { missile: Missile; far: number; now: boolean } | null =>
  d.missiles
    .filter((m) => m.at === "him")
    .map((missile) => {
      const far = apart(missile, him);
      return { missile, far, now: far < fight.flares.far };
    })
    .reduce<{ missile: Missile; far: number; now: boolean } | null>((a, b) => (a && a.far <= b.far ? a : b), null);
