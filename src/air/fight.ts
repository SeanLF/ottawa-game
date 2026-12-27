import { z } from "zod";
import type { Aero } from "../planes/stunts.ts";
import { escort, mayFire } from "./escort.ts";
import raw from "./fight.json" with { type: "json" };
import places from "./quiet.json" with { type: "json" };

const n = z.number().positive(),
  share = z.number().min(0).max(1),
  stock = { many: n.int(), back: n };
export const fight = z
  .strictObject({
    why: z.string(),
    begins: n,
    warns: n,
    low: n.min(150),
    shy: n,
    rests: n,
    worn: n.min(0.334).max(0.49),
    waves: z
      .array(
        z.strictObject({
          planes: n.int().max(4),
          dodges: share,
          hunt: n.int(),
          each: n,
          aces: z.number().int().nonnegative(),
        }),
      )
      .min(1),
    eases: n.int(),
    cannon: z.strictObject({ far: n, cone: n, each: n, hurts: share }),
    lock: z.strictObject({ wide: n, keeps: n, near: n, far: n, takes: n }),
    missile: z.strictObject({ ...stock, faster: n, least: n, gains: n, turns: n, lasts: n, hits: n, again: n }),
    theirs: z.strictObject({
      faster: n,
      least: n,
      gains: n,
      turns: n,
      lasts: n,
      hits: n,
      takes: n,
      wide: n,
      near: n,
      far: n,
    }),
    flares: z.strictObject({ ...stock, throws: n.int(), lasts: n, near: n, far: n, falls: share }),
    escape: z.strictObject({ turns: share, eases: share, holds: n, far: n, near: n }),
    foe: z.strictObject({
      least: n,
      most: n,
      over: n,
      turns: n,
      breaks: n,
      climbs: n.max(1.3),
      eases: n,
      gains: n,
      behind: n,
      ahead: n,
      weaves: n,
      sees: n,
      leads: n,
      level: n,
      high: n,
      cuts: n,
      swaps: n,
      shakes: n,
      brakes: n,
      slows: share,
      away: n,
      wakes: n,
      fooled: n,
      apart: n,
      floor: n,
      from: n,
      minds: n,
    }),
  })
  .parse(raw);
/** Hospitals and places of worship, from OpenStreetMap, whole metres. */
export const quiet = z
  .array(z.tuple([z.number(), z.number()]))
  .min(200)
  .parse(places);
interface Spot {
  x: number;
  y: number;
}
export interface Point extends Spot {
  z: number;
}
const G = 9.81,
  /** Going away from so near, a missile has missed. */ PASSED = 180,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)),
  toward = (v: number, to: number, step: number): number => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
export const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Nothing that shoots or was shot flies over here. */
export const open = (at: Spot): boolean =>
  mayFire(at) && !quiet.some(([x, y]) => Math.abs(x - at.x) < fight.shy && Math.hypot(x - at.x, y - at.y) < fight.shy);
/** Whether anybody may shoot here at all, so high over the ground. */
export const free = (at: Spot, lift: number): boolean => lift >= fight.low && open(at);
/** Where a nose points. */
export const nose = (face: number, pitch: number): Point => ({
  x: Math.cos(face) * Math.cos(pitch),
  y: Math.sin(face) * Math.cos(pitch),
  z: Math.sin(pitch),
});
/** How far beside where he points something is, in radians. */
export const beside = (from: Point, way: Point, to: Point): number => {
  const far = apart(from, to) || 1;
  return Math.acos(clamp(((to.x - from.x) * way.x + (to.y - from.y) * way.y + (to.z - from.z) * way.z) / far, -1, 1));
};

/** Him in his plane. `turns`: how hard, as a share of what it can. */
export interface Him extends Point {
  face: number;
  pitch: number;
  v: number;
  turns: number /** How fast his nose goes round, to the left, in radians a second. */;
  yaw: number;
  act: Aero["act"];
}
/** Where he will be in a while when he goes on turning like this, and where his nose points then. */
const soon = (him: Him, s: number): Point & { face: number } => {
  const face = him.face + him.yaw * s,
    mid = him.face + (him.yaw * s) / 2,
    half = (him.yaw * s) / 2,
    far = him.v * Math.cos(him.pitch) * s * (Math.abs(half) < 1e-3 ? 1 : Math.sin(half) / half);
  return {
    x: him.x + Math.cos(mid) * far,
    y: him.y + Math.sin(mid) * far,
    z: him.z + Math.sin(him.pitch) * him.v * s,
    face,
  };
};
/** `brakes` before him, so that he flies past; `hunts` behind him, `runs` before him, `breaks` away from his lock, `passes` by because he braked. */
type Role = "brakes" | "hunts" | "runs" | "breaks" | "passes";
export interface Foe extends Point {
  id: number;
  v: number;
  face: number;
  pitch: number;
  bank: number;
  role: Role;
  since: number /** It knows how to brake. */;
  ace: boolean /** Which way it turns first. */;
  side: 1 | -1;
  hp: number /** How long it has him before its nose. */;
  held: number /** How long he has it in his lock. */;
  feels: number;
}
export const comes = (him: Him, k: number, many: number, id: number, t: number, ace = false): Foe => {
  const c = Math.cos(him.face),
    s = Math.sin(him.face),
    side = k % 2 ? -1 : 1,
    off = side * (220 + 160 * Math.floor(k / 2));
  return {
    id,
    x: him.x - c * fight.foe.from - s * off,
    y: him.y - s * fight.foe.from + c * off,
    z: him.z + 120 + 60 * k,
    v: him.v + 60,
    face: him.face,
    pitch: 0,
    bank: 0,
    role: k < Math.ceil(many / 2) ? "runs" : "hunts",
    since: t,
    side,
    ace,
    hp: 1,
    held: 0,
    feels: 0,
  };
};
/** It turns its nose no faster than it can, and lies in its turn. `floor` from the sea up. */
const steers = (f: Foe, to: Point, v: number, hard: number, floor: number, dt: number): Foe => {
  const { foe } = fight,
    off = wrap(Math.atan2(to.y - f.y, to.x - f.x) - f.face),
    turn = clamp(off * 1.6, -hard, hard),
    up = Math.max(to.z, floor) - f.z,
    want = clamp(Math.atan2(up, Math.max(200, Math.hypot(to.x - f.x, to.y - f.y) * 0.7)), -foe.climbs, foe.climbs),
    soft = 1 - Math.exp(-foe.eases * dt);
  const pitch = f.pitch + (want - f.pitch) * soft,
    fast = toward(f.v, clamp(v, foe.least, foe.most), foe.gains * dt),
    flat = fast * Math.cos(pitch) * dt;
  return {
    ...f,
    v: fast,
    pitch,
    face: wrap(f.face + turn * dt),
    bank: f.bank + (clamp(Math.atan((-turn * fast) / G), -1.35, 1.35) - f.bank) * soft,
    x: f.x + Math.cos(f.face) * flat,
    y: f.y + Math.sin(f.face) * flat,
    z: Math.max(floor - 60, f.z + Math.sin(pitch) * fast * dt),
  };
};
/** One of them a moment later. `fires` when it has had him before its nose for long enough and may. */
export const flies = (
  was: Foe,
  him: Him,
  {
    t,
    dt,
    locked,
    floor,
    may,
    others,
  }: { t: number; dt: number; locked: boolean; floor: number; may: boolean; others: readonly Foe[] },
): { foe: Foe; fires: boolean } => {
  const { foe, theirs } = fight,
    way = nose(him.face, him.pitch),
    far = apart(was, him),
    ahead = (was.x - him.x) * way.x + (was.y - him.y) * way.y + (was.z - him.z) * way.z,
    age = t - was.since,
    turns = (role: Role): Foe => ({ ...was, role, since: t, held: 0, feels: 0 });
  let f: Foe = { ...was, feels: locked ? was.feels + dt : 0 };
  if (f.role === "hunts" && him.act === "brake" && ahead < 0 && far < 1400) f = turns("passes");
  else if (f.role === "runs" && f.ace && f.feels > foe.wakes && far < foe.ahead * 1.6)
    f = { ...turns("brakes"), ace: false };
  else if (f.role === "brakes" && age > foe.brakes) f = turns("hunts");
  else if (f.role === "runs" && f.feels > foe.wakes) f = { ...turns("breaks"), side: was.side === 1 ? -1 : 1 };
  else if (
    (f.role === "breaks" && age > foe.shakes) ||
    (f.role === "passes" && (age > foe.fooled * 2 || (age > foe.fooled && ahead > foe.ahead * 0.8)))
  )
    f = turns("runs");
  let to: Point,
    v: number,
    hard = Math.max(foe.turns, Math.abs(him.yaw) * 1.1);
  /** In a tight turn everything is nearer. */
  const round = him.v / Math.max(0.01, Math.abs(him.yaw)),
    before = Math.min(foe.ahead, round * 0.55),
    lead = Math.min(before + foe.leads, round * 0.95);
  if (f.role === "hunts" && ahead > -150) {
    const s = f.side * 240;
    to = {
      x: him.x + way.x * 200 - Math.sin(him.face) * s,
      y: him.y + way.y * 200 + Math.cos(him.face) * s,
      z: him.z + 70,
    };
    v = him.v - 100;
  } else if (f.role === "hunts") {
    to = { x: him.x - way.x * 40, y: him.y - way.y * 40, z: him.z + 6 };
    v = him.v + clamp((far - foe.behind) * 0.35, -90, 130);
  } else if (f.role === "brakes") {
    to = { x: f.x + Math.cos(f.face) * 800, y: f.y + Math.sin(f.face) * 800, z: f.z + 200 };
    v = him.v * foe.slows;
    hard = 0.1;
  } else if (f.role === "breaks") {
    const a = him.face + f.side * foe.away;
    to = { x: f.x + Math.cos(a) * 600, y: f.y + Math.sin(a) * 600, z: f.z + (Math.sin(f.id) > 0 ? 160 : -120) };
    v = Math.max(200, him.v * 1.12);
    hard = foe.breaks;
  } else if (f.role === "passes") {
    const on = Math.min(Math.max(500, ahead + 450), round * 0.95),
      at = soon(him, on / Math.max(120, him.v));
    to = { x: at.x, y: at.y, z: at.z + 8 };
    v = him.v + (ahead < -150 ? 260 : 150);
    hard = 0.6;
  } else {
    const at = soon(him, lead / Math.max(120, him.v)),
      wide = Math.sin(t * 0.55 + f.id * 1.7) * foe.weaves,
      high = Math.sin(t * 0.4 + f.id) * foe.weaves * 0.25;
    to = {
      x: at.x - Math.sin(at.face) * wide,
      y: at.y + Math.cos(at.face) * wide,
      z: at.z + clamp((foe.level - at.z) * 0.2, -90, 90) + high,
    };
    v = him.v + clamp((before - ahead) * 0.5, -110, 270);
    hard = beside(him, way, f) > foe.sees ? foe.cuts : Math.max(foe.turns, Math.abs(him.yaw) * 1.4);
  }
  /** He could not follow them any higher. */
  to.z = Math.min(to.z, foe.high);
  if (far < 1500) v = Math.min(v, him.v + foe.over);
  /** Nobody flies through anybody. */
  for (const o of [him, ...others]) {
    const near = apart(f, o);
    if (o !== was && near < foe.apart * 2.5) {
      to.z += (f.z >= o.z ? 1 : -1) * (f.role === "passes" ? 30 : 140);
    }
  }
  const next = steers(f, to, v, hard, floor, dt),
    has =
      f.role === "hunts" &&
      ahead < 0 &&
      far > theirs.near &&
      far < theirs.far &&
      beside(next, nose(next.face, next.pitch), him) < theirs.wide,
    held = has ? f.held + dt : 0,
    fires = may && held >= theirs.takes;
  return { foe: { ...next, held: fires ? 0 : held }, fires };
};
/** It is over for them: away from the Hill, and up. */
export const goes = (f: Foe, floor: number, dt: number): Foe => {
  const away = Math.atan2(f.y - escort.hill[1], f.x - escort.hill[0]) + f.side * 0.3;
  return steers(
    f,
    { x: f.x + Math.cos(away) * 900, y: f.y + Math.sin(away) * 900, z: f.z + 160 },
    fight.foe.most,
    fight.foe.turns,
    floor,
    dt,
  );
};
/** Who hunts and who runs before him: never more behind him than this wave has, never everybody, and they change places. The last one does both in turn. */
export const roles = (foes: readonly Foe[], hunt: number, t: number): Foe[] => {
  const settled = foes.filter((f) => f.role === "hunts" || f.role === "runs"),
    hunters = settled.filter((f) => f.role === "hunts"),
    runners = settled.filter((f) => f.role === "runs"),
    old = (list: readonly Foe[]): Foe | null =>
      list.reduce<Foe | null>((a, b) => (a && a.since <= b.since ? a : b), null),
    late = (f: Foe | null): boolean =>
      f !== null && t - f.since > fight.foe.swaps * (foes.length === 1 && f.role === "hunts" ? 0.3 : 1),
    most = Math.min(hunt, Math.max(1, foes.length - 1));
  const out = new Map<number, Role>(),
    tired = old(hunters),
    bored = old(runners.filter((f) => foes.length === 1 || t - f.since > fight.foe.fooled));
  if (foes.length === 1) {
    const [f] = foes;
    if (late(f)) out.set(f.id, f.role === "hunts" ? "passes" : f.role === "runs" ? "hunts" : f.role);
  } else if (
    hunters.length < most &&
    bored &&
    runners.length > 1 - Number(hunters.length === 0 && foes.length > settled.length)
  )
    out.set(bored.id, "hunts");
  else if (hunters.length > most && tired) out.set(tired.id, "passes");
  else if (late(tired) && bored && tired) {
    out.set(tired.id, "passes");
    out.set(bored.id, "hunts");
  }
  return foes.map((f) => {
    const role = out.get(f.id);
    return role && role !== f.role ? { ...f, role, since: t, held: 0 } : f;
  });
};

/** `at`: whom it flies for, a plane, him, or one of the flares; null when it has lost everybody and goes straight on. */
export interface Missile extends Point {
  id: number;
  mine: boolean;
  vx: number;
  vy: number;
  vz: number;
  born: number;
  at: { foe: number } | { flare: number } | "him" | null /** How long he has turned hard before it. */;
  strain: number /** So long he had turned hard already when it came near: it follows that, until he lets the turn down. */;
  early: number;
}
export interface Flare extends Point {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  born: number;
}
export const launched = (
  from: Point & { face: number; pitch: number; v: number },
  id: number,
  at: Missile["at"],
  t: number,
): Missile => {
  const w = nose(from.face, from.pitch),
    v = from.v + 30;
  return {
    id,
    mine: at !== "him",
    x: from.x + w.x * 9,
    y: from.y + w.y * 9,
    z: from.z + w.z * 9 - 1,
    vx: w.x * v,
    vy: w.y * v,
    vz: w.z * v,
    born: t,
    at,
    strain: 0,
    early: 0,
  };
};
/** It turns towards where its target will be, no faster than it can, and hits when it passes close by within this step. Once it is past, it is lost. */
export const homes = (
  m: Missile,
  target: (Point & { vx: number; vy: number; vz: number }) | null,
  { speed, gains, turns, hits }: { speed: number; gains: number; turns: number; hits: number },
  dt: number,
): { missile: Missile; hit: boolean } => {
  const v0 = Math.hypot(m.vx, m.vy, m.vz) || 1,
    v = toward(v0, speed, gains * dt);
  let [x, y, z] = [m.vx / v0, m.vy / v0, m.vz / v0],
    hit = false,
    past = false;
  if (target) {
    const far = apart(m, target),
      soon = Math.min(2.5, far / v),
      dx = target.x + target.vx * soon - m.x,
      dy = target.y + target.vy * soon - m.y,
      dz = target.z + target.vz * soon - m.z,
      l = Math.hypot(dx, dy, dz) || 1,
      off = Math.acos(clamp((x * dx + y * dy + z * dz) / l, -1, 1)),
      k = off < 1e-4 ? 1 : Math.min(1, (turns * dt) / off);
    x += (dx / l - x) * k;
    y += (dy / l - y) * k;
    z += (dz / l - z) * k;
    const s = Math.hypot(x, y, z) || 1;
    x /= s;
    y /= s;
    z /= s;
    /** The nearest it comes in this step, seen from the target. */
    const rx = m.x - target.x,
      ry = m.y - target.y,
      rz = m.z - target.z,
      wx = x * v - target.vx,
      wy = y * v - target.vy,
      wz = z * v - target.vz,
      w2 = wx * wx + wy * wy + wz * wz || 1,
      at = clamp(-(rx * wx + ry * wy + rz * wz) / w2, 0, dt);
    hit = Math.hypot(rx + wx * at, ry + wy * at, rz + wz * at) < hits;
    past = !hit && rx * wx + ry * wy + rz * wz > 0 && far < PASSED;
  }
  return {
    missile: {
      ...m,
      at: past ? null : m.at,
      vx: x * v,
      vy: y * v,
      vz: z * v,
      x: m.x + x * v * dt,
      y: m.y + y * v * dt,
      z: m.z + z * v * dt,
    },
    hit,
  };
};
/** Whether he has shaken it off with his flying: a hard turn that begins while it is near, a roll or a loop. Whoever goes round and round all the time does not lose it. */
export const shaken = (m: Missile, him: Him, dt: number): Missile => {
  const { escape: e } = fight,
    far = apart(m, him);
  if (m.at !== "him" || far < e.near) return m;
  if (far > e.far) return { ...m, strain: 0, early: him.turns >= e.turns ? m.early + dt : 0 };
  const early = him.turns > e.eases ? m.early : 0,
    strain =
      him.act === "roll" || him.act === "loop"
        ? m.strain + dt * 2
        : him.turns >= e.turns && early < e.holds
          ? m.strain + dt
          : Math.max(0, m.strain - dt);
  return strain >= e.holds ? { ...m, strain, early, at: null } : { ...m, strain, early };
};
/** The flares he throws go down and to both sides behind him. The nearest missile that is in reach takes one, and so does every other. */
export const thrown = (him: Him, id: number, t: number): Flare[] =>
  Array.from({ length: fight.flares.throws }, (_, k) => {
    const w = nose(him.face, him.pitch),
      side = (k % 2 ? 1 : -1) * (26 + 9 * k),
      v = him.v * fight.flares.falls;
    return {
      id: id + k,
      x: him.x - w.x * 7,
      y: him.y - w.y * 7,
      z: him.z,
      vx: w.x * v + Math.sin(him.face) * side,
      vy: w.y * v - Math.cos(him.face) * side,
      vz: w.z * v - 12,
      born: t,
    };
  });
export const lured = (m: Missile, him: Him, flares: readonly Flare[]): Missile => {
  const far = apart(m, him),
    { near, far: reach } = fight.flares;
  return m.at === "him" && flares.length && far > near && far < reach
    ? { ...m, at: { flare: flares[m.id % flares.length].id } }
    : m;
};
export const burns = (f: Flare, dt: number): Flare => {
  const slow = Math.exp(-0.7 * dt);
  return {
    ...f,
    x: f.x + f.vx * dt,
    y: f.y + f.vy * dt,
    z: f.z + f.vz * dt,
    vx: f.vx * slow,
    vy: f.vy * slow,
    vz: f.vz * slow - 7 * dt,
  };
};
/** Which one his cannon meets now, if any. */
export const struck = (him: Him, foes: readonly Foe[]): Foe | null => {
  const way = nose(him.face, him.pitch),
    { far, cone } = fight.cannon;
  return foes.reduce<Foe | null>((best, f) => {
    const d = apart(him, f);
    return d < far && beside(him, way, f) < Math.max(cone, 9 / d) && (!best || d < apart(him, best)) ? f : best;
  }, null);
};
