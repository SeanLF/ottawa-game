import type { Shown } from "./draw";
import type { Kind } from "./loft.ts";
import { eased, type Held, poseOf, type Stance } from "./pose.ts";
import table from "./wild.json" with { type: "json" };

type Pair = readonly number[];
export type On = "lawn" | "water" | "ice";
export interface Home { name: string; on: On; at: Pair; r: number; many: Pair; months?: readonly number[]; /** Where they cross a road, in single file. */ path?: readonly Pair[] }
export type Goose = typeof table.geese;
export const geese = table.geese, homes = table.homes as unknown as readonly Home[];
/** What the birds ask the city. `clear` is the highest roof on the way, `fits` whether one may stand or swim there. */
export interface Ground { fits: (x: number, y: number, on: On) => boolean; height: (x: number, y: number, on: On) => number | null; clear: (ax: number, ay: number, bx: number, by: number) => number }
/** He, or a noise: how far off, how fast and whether on something with wheels. */
export interface Near { far: number; speed: number; rides: boolean }
export type Fear = "none" | "heads" | "walk" | "fly";
export type Mood = "graze" | "look" | "walk" | "sit" | "swim" | "float" | "heads" | "away" | "hiss" | "file" | "fly";
interface Flight { from: Pair; to: Pair; at: number; long: number; high: number }
export interface Bird extends Shown { mood: Mood; until: number; goal: Pair; v: number; parent: Bird | null; family: boolean; flight: Flight | null; still: number; /** How far it went since somebody looked at the ground before it. */ trod: number }
export interface Flock { home: Home; on: On; birds: Bird[]; /** The line they go in, one behind the other, and how far the first has come. */ line: { path: readonly Pair[]; s: number; long: number; road: boolean } | null; next: number; /** The one that goes for him, since when, and when it has had enough. */ angry: { who: Bird; since: number; close: number; told: boolean } | null; rests: number; close: number; gone: boolean }
export interface Him extends Near { x: number; y: number; lift: number }
type Luck = () => number;

export const between = ([a, b]: Pair, luck: Luck): number => a + (b - a) * luck();
/** How afraid they are of him: a slow walker may come near, a runner less, wheels least. */
export const fearOf = ({ heads, walks, runs, flees, rolls, wheels }: Goose["shy"], { far, speed, rides }: Near): Fear => {
  const flies = rides ? (speed > rolls ? wheels : walks * 0.5) : speed > runs ? flees : 0;
  return far < flies ? "fly" : far < walks ? "walk" : far < Math.max(heads, flies * 1.5) ? "heads" : "none";
};
/** How many live at a place in this month and this city; none when it is not their time. */
export const manyAt = (g: Goose, { many, months }: Pick<Home, "many" | "months">, month: number, city: string, luck: number): number => {
  const share = (months ? (months.includes(month) ? 1 : 0) : g.months[month - 1]) * ((g.cities as Record<string, number>)[city] ?? 0);
  return share > 0 ? Math.min(g.most, Math.max(2, Math.round((many[0] + (many[1] - many[0]) * luck) * share))) : 0;
};
/** What one does next, by the shares of a table, and for how long. */
export const next = (does: Readonly<Record<string, Pair>>, luck: Luck): { mood: Mood; long: number } => {
  const all = Object.entries(does);
  let left = luck() * all.reduce((a, [, [share]]) => a + share, 0);
  for (const [mood, [share, ...long]] of all) if ((left -= share) <= 0) return { mood: mood as Mood, long: between(long, luck) };
  const [mood, [, ...long]] = all[all.length - 1];
  return { mood: mood as Mood, long: between(long, luck) };
};
/** A place `s` metres along a line; before its beginning and after its end it goes straight on. */
export const along = (path: readonly Pair[], s: number): { x: number; y: number; face: number } => {
  let left = s;
  for (let k = 1; ; k += 1) {
    const [ax, ay] = path[k - 1], [bx, by] = path[k], d = Math.hypot(bx - ax, by - ay) || 1;
    if (left <= d || k === path.length - 1) return { x: ax + (bx - ax) * left / d, y: ay + (by - ay) * left / d, face: Math.atan2(by - ay, bx - ax) };
    left -= d;
  }
};
export const longOf = (path: readonly Pair[]): number => path.reduce((a, [x, y], k) => a + (k ? Math.hypot(x - path[k - 1][0], y - path[k - 1][1]) : 0), 0);
/** Where they come down again: 60 to 150 m off, rather away from him than past him. */
export const landing = (g: Goose, [x, y]: Pair, him: Pick<Him, "x" | "y">, ground: Pick<Ground, "fits">, on: On, luck: Luck): { x: number; y: number; on: On } | null => {
  const off = Math.atan2(y - him.y, x - him.x), { from, to, keeps, tries } = g.flight;
  for (let k = 0; k < tries; k += 1) {
    const a = off + (luck() - 0.5) * Math.PI * (0.8 + 1.2 * k / tries), d = between([from, to], luck), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (Math.hypot(px - him.x, py - him.y) < keeps) continue;
    for (const o of on === "water" ? (["water", "lawn"] as const) : (["lawn", "water"] as const)) if (ground.fits(px, py, o)) return { x: px, y: py, on: o };
  }
  return null;
};
/** Where one is in the air, `u` from 0 to 1 of its way: it climbs steeply, goes level and comes down slowly. */
export const flown = ({ from, to, high }: Pick<Flight, "from" | "to" | "high">, u: number): { x: number; y: number; z: number } => {
  const t = Math.max(0, Math.min(1, u)), s = t * 0.6 + t * t * (3 - 2 * t) * 0.4, up = Math.sin(Math.PI * t ** 0.75);
  return { x: from[0] + (to[0] - from[0]) * s, y: from[1] + (to[1] - from[1]) * s, z: from[2] + (to[2] - from[2]) * t + high * Math.max(0, up) };
};
/** The place of the k-th in a V: how far behind the first and how far to the side. */
export const slot = (k: number, { back, side }: Pick<Goose["skein"], "back" | "side">): { back: number; side: number } => { const rank = Math.ceil(k / 2); return { back: rank * back, side: (k % 2 ? 1 : -1) * rank * side }; };

const TAU = Math.PI * 2, TURNS = 3, STRIDE = 0.5, LOOKS = 0.15, AHEAD = 0.3, /** A line goes off when so many stand ready; the others catch up. */ FIRST = 4, HELD: Held = { turns: [0, 0, 0], yaw: 0, pitch: 0, sit: 0, open: 0 };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const hatch = (kind: Kind, x: number, y: number, z: number, luck: Luck): Bird => ({ ...HELD, ...poseOf(kind, "stand"), kind, x, y, z, face: luck() * TAU, size: kind === "goose" ? 0.92 + luck() * 0.16 : 1, tint: 0.88 + luck() * 0.24, phase: luck() * TAU, stride: 0, flap: luck() * TAU, beat: 0, roll: 0, aloft: false, mood: "look", until: 0, goal: [x, y], v: 0, parent: null, family: false, flight: null, still: luck(), trod: 1 });
/** Sets a flock down round a place of its home, with families in spring; null when there is no room, or the ground is not there yet. */
export const settle = (g: Goose, home: Home, many: number, month: number, ground: Ground, luck: Luck): Flock | null => {
  const wide = 2.5 + many * 0.42, birds: Bird[] = [], centre = ((): Pair | null => { for (let k = 0; k < 60; k += 1) { const a = luck() * TAU, d = Math.sqrt(luck()) * home.r * 0.7, x = home.at[0] + Math.cos(a) * d, y = home.at[1] + Math.sin(a) * d; if (ground.fits(x, y, home.on)) return [x, y]; } return null; })();
  if (!centre) return null;
  const young = home.on !== "ice" && g.young.months.includes(month), families = young ? Math.min(g.young.flocks, Math.floor(many / 5)) : 0;
  const lands = (kind: Kind, [cx, cy]: Pair, r: number): Bird | null => {
    for (let k = 0; k < 14; k += 1) {
      const a = luck() * TAU, d = Math.sqrt(luck()) * r, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, z = ground.height(x, y, home.on);
      if (z !== null && ground.fits(x, y, home.on) && birds.every((b) => Math.hypot(b.x - x, b.y - y) > g.apart * (kind === "goose" ? 1 : 0.3))) return hatch(kind, x, y, z, luck);
    }
    return null;
  };
  for (let k = 0; k < many; k += 1) {
    const mother = lands("goose", centre, wide);
    if (!mother) continue;
    birds.push(mother);
    if (k >= families) continue;
    mother.family = true;
    const size = g.young.sizes[g.young.months.indexOf(month)];
    for (let q = Math.round(between(g.young.many, luck)); q > 0; q -= 1) { const one = lands("gosling", [mother.x, mother.y], g.young.near); if (one) birds.push(Object.assign(one, { parent: mother, family: true, size: size * (0.94 + luck() * 0.12) })); }
    const father = lands("goose", [mother.x, mother.y], 2.5);
    if (father) birds.push(Object.assign(father, { family: true, size: 1.06 }));
  }
  return birds.length < 2 ? null : { home: { ...home, at: centre }, on: home.on, birds, line: null, next: 0, angry: null, rests: 0, close: 0, gone: false };
};

const STANCES: Record<Mood, Stance> = { graze: "graze", look: "up", walk: "walk", sit: "rest", swim: "swim", float: "swim", heads: "up", away: "walk", hiss: "hiss", file: "walk", fly: "fly" };
/** One step of a flock: what frightens it, what it does as a whole, then each bird. `told` hears what others want to know. */
export const steps = (g: Goose, f: Flock, dt: number, t: number, him: Him, night: boolean, ground: Ground, luck: Luck, told: (what: "honk" | "up" | "chased", x: number, y: number) => void, loud = Infinity): void => {
  const { shy, pace, chase } = g, near = f.birds.reduce((a, b) => (b.mood === "fly" ? a : Math.min(a, Math.hypot(b.x - him.x, b.y - him.y))), Infinity), low = him.lift < shy.lift;
  const fear = loud < shy.shot ? "fly" : low ? fearOf(shy, { far: Math.max(near, him.lift), speed: him.speed, rides: him.rides }) : "none";
  const water = f.on === "water", middle = f.birds.reduce<[number, number]>((a, b) => [a[0] + b.x / f.birds.length, a[1] + b.y / f.birds.length], [0, 0]);
  const flees = (b: Bird, quick: boolean): void => { const off = Math.atan2(b.y - him.y, b.x - him.x) + (luck() - 0.5) * 0.7, d = quick ? 14 : 4 + luck() * 4; for (const turn of [0, 0.6, -0.6, 1.3, -1.3]) { const goal: Pair = [b.x + Math.cos(off + turn) * d, b.y + Math.sin(off + turn) * d]; if (ground.fits(goal[0], goal[1], f.on)) { b.goal = goal; break; } } b.mood = "away"; b.v = quick ? Math.max(b.v, pace.young) : b.v; b.until = t + (quick ? 5 : 2.5 + luck() * 2); };
  if (fear === "fly" && f.birds.some((b) => b.mood !== "fly" && !b.family)) {
    f.line = null;
    f.angry = null;
    const spot = landing(g, middle, him, ground, f.on, luck), way = Math.atan2(middle[1] - him.y, middle[0] - him.x);
    let k = 0;
    for (const b of f.birds) {
      if (b.mood === "fly") continue;
      if (b.family) { flees(b, true); continue; }
      const to = spot ? ((): Pair => { for (let q = 0; q < 8; q += 1) { const a = luck() * TAU, d = Math.sqrt(luck()) * (2 + f.birds.length * 0.35), x = spot.x + Math.cos(a) * d, y = spot.y + Math.sin(a) * d; if (ground.fits(x, y, spot.on)) return [x, y, ground.height(x, y, spot.on) ?? b.z]; } return [spot.x, spot.y, ground.height(spot.x, spot.y, spot.on) ?? b.z]; })() : [b.x + Math.cos(way) * 380, b.y + Math.sin(way) * 380, b.z + 45];
      const long = Math.hypot(to[0] - b.x, to[1] - b.y), high = Math.max(g.flight.high, ground.clear(b.x, b.y, to[0], to[1]) + g.flight.over) + luck() * 2.5;
      b.flight = { from: [b.x, b.y, b.z], to, at: t + (k ? 0.05 + luck() * g.flight.late : 0), long: long / g.flight.speed + 1.6, high };
      b.mood = "fly";
      k += 1;
    }
    told("up", middle[0], middle[1]);
    if (!f.birds.some((b) => b.family)) { f.gone = !spot; if (spot) { f.on = spot.on; f.home = { ...f.home, at: [spot.x, spot.y], path: undefined }; } }
    f.next = t + 60;
  }
  f.close = !him.rides && near < shy.hisses && him.speed < shy.runs ? f.close + dt : 0;
  if (!f.angry && f.close > chase.waits && t > f.rests && f.on === "lawn" && fear === "walk") {
    const who = f.birds.filter((b) => !b.parent && b.mood !== "fly").sort((a, b) => Number(b.family) - Number(a.family) || Math.hypot(a.x - him.x, a.y - him.y) - Math.hypot(b.x - him.x, b.y - him.y))[0];
    if (who) { f.angry = { who, since: t, close: 0, told: false }; who.mood = "hiss"; f.line = null; told("honk", who.x, who.y); }
  }
  if (f.angry) {
    const { who, since } = f.angry, far = Math.hypot(who.x - him.x, who.y - him.y);
    if (far < 4) f.angry.close += dt;
    if (f.angry.close > chase.counts && !f.angry.told) { f.angry.told = true; told("chased", who.x, who.y); }
    if (who.mood !== "hiss" || t - since > chase.long || far > chase.gives || Math.hypot(who.x - f.home.at[0], who.y - f.home.at[1]) > chase.from + f.home.r) { if (who.mood === "hiss") { who.mood = "look"; who.until = t + 3; } f.angry = null; f.rests = t + chase.rests; }
  }
  if (!f.line && t > f.next && fear === "none" && !f.angry && f.birds.every((b) => b.mood !== "fly")) {
    const road = f.home.path && f.on === "lawn" ? f.home.path : null, lead = f.birds[0];
    if (f.next === 0) f.next = t + between(road ? g.file.every : g.swims.every, luck) * 0.35;
    else if (road) { if (Math.hypot(him.x - road[0][0], him.y - road[0][1]) < g.file.near) { const back = Math.hypot(middle[0] - road[0][0], middle[1] - road[0][1]) > Math.hypot(middle[0] - road[road.length - 1][0], middle[1] - road[road.length - 1][1]), path = back ? [...road].reverse() : road; f.line = { path, s: 0, long: longOf(path), road: true }; } else f.next = t + 5; }
    else if (water) { for (let k = 0; k < 12 && !f.line; k += 1) { const a = luck() * TAU, d = Math.sqrt(luck()) * f.home.r, end: Pair = [f.home.at[0] + Math.cos(a) * d, f.home.at[1] + Math.sin(a) * d], path = [[lead.x, lead.y], end], long = longOf(path); if (long > 12 && Array.from({ length: Math.ceil(long / 3) + 1 }, (_, q) => along(path, Math.min(long, q * 3))).every((p) => ground.fits(p.x, p.y, "water"))) f.line = { path, s: 0, long, road: false }; } if (!f.line) f.next = t + 8; }
    else f.next = t + 60;
    if (f.line) for (const b of f.birds) b.mood = "file";
  }
  const gap = water ? g.swims.gap : g.file.gap;
  if (f.line) {
    const { line } = f, waits = f.birds.slice(0, FIRST).some((b, k) => { const p = along(line.path, line.s - k * gap); return Math.hypot(p.x - b.x, p.y - b.y) > 2.2 && line.s < 0.5; });
    if (fear === "walk") { f.line = null; f.next = t + 20; for (const b of f.birds) if (b.mood === "file") b.until = 0; } else {
      if (!waits) line.s += (water ? pace.swim : pace.file) * dt;
      if (line.s > line.long + f.birds.length * gap + 1) { const [x, y] = line.path[line.path.length - 1]; f.line = null; if (!line.road) f.home = { ...f.home }; else f.home = { ...f.home, at: [x, y] }; f.next = t + between(line.road ? g.file.every : g.swims.every, luck); for (const b of f.birds) { b.mood = "look"; b.until = t + luck() * 4; } }
    }
  }
  for (const [k, b] of f.birds.entries()) one(g, f, b, k, gap, dt, t, him, fear, night, ground, luck, flees);
};
const one = (g: Goose, f: Flock, b: Bird, k: number, gap: number, dt: number, t: number, him: Him, fear: Fear, night: boolean, ground: Ground, luck: Luck, flees: (b: Bird, quick: boolean) => void): void => {
  const { pace } = g, far = Math.hypot(b.x - him.x, b.y - him.y), afloat = f.on === "water";
  if (b.mood === "fly" && b.flight) {
    const { from, to, at, long } = b.flight, u = (t - at) / long;
    if (u < 0) { Object.assign(b, eased(b, { ...HELD, ...poseOf(b.kind, "up"), sit: afloat ? 1 : 0 }, 12, dt)); return; }
    if (u >= 1) { b.flight = null; b.mood = "look"; b.until = t + 2 + luck() * 5; b.aloft = false; b.beat = 0; b.x = to[0]; b.y = to[1]; b.z = to[2]; b.v = 0; return; }
    const p = flown(b.flight, u), slow = flown(b.flight, Math.max(0, u - 0.01)), climbs = (p.z - slow.z) / Math.max(0.01, Math.hypot(p.x - slow.x, p.y - slow.y)), brakes = u > 0.93, way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    Object.assign(b, eased(b, { ...HELD, ...poseOf(b.kind, brakes ? "brake" : climbs > 0.25 ? "climb" : "fly"), open: u > 0.985 ? 0.3 : 1 }, 7, dt), { x: p.x, y: p.y, z: p.z, aloft: true });
    b.face += wrap(way - b.face) * Math.min(1, dt * 6);
    b.beat = b.beat + ((climbs > 0.1 || brakes ? 0.95 : 0.6) - b.beat) * Math.min(1, dt * 6);
    b.flap += dt * TAU * (climbs > 0.1 ? 4.6 : 3.7);
    b.stride = 0;
    return;
  }
  if (b.mood !== "hiss" && b.mood !== "file") {
    if (fear === "walk" && far < g.shy.walks * 1.15 && b.mood !== "away") flees(b, false);
    else if (fear === "heads" && far < g.shy.heads && (b.mood === "graze" || b.mood === "sit") && luck() < dt * 1.6) { b.mood = "heads"; b.until = t + 2 + luck() * 3; }
    else if (t > b.until) {
      const does = next(afloat ? g.water : night || f.on === "ice" ? g.night : g.lawn, luck), base = b.parent ?? null, [cx, cy] = base ? [base.x, base.y] : f.home.at, r = base ? g.young.near : 3 + f.birds.length * 0.45, a = luck() * TAU, d = Math.sqrt(luck()) * r, goal: Pair = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      b.mood = does.mood;
      b.until = t + does.long;
      if (does.mood === "walk" || does.mood === "swim") { if (ground.fits(goal[0], goal[1], f.on)) b.goal = goal; else b.mood = afloat ? "float" : "graze"; }
      if (base && !afloat && base.mood === "sit") b.mood = "sit";
    }
    if (b.parent && Math.hypot(b.parent.x - b.x, b.parent.y - b.y) > g.young.near * 1.6 && b.mood !== "away") { b.mood = afloat ? "swim" : "walk"; b.goal = [b.parent.x, b.parent.y]; b.until = t + 1; }
  }
  const { mood } = b, hold: Held = { ...HELD, ...poseOf(b.kind, STANCES[mood]), sit: afloat || mood === "sit" ? 1 : 0 };
  let want = 0, way = b.face;
  if (mood === "file" && f.line) { const p = along(f.line.path, f.line.s - k * gap), d = Math.hypot(p.x - b.x, p.y - b.y); want = Math.min(afloat ? 0.9 : 1.1, d * 1.6); if (d > 0.12) way = Math.atan2(p.y - b.y, p.x - b.x); else way = p.face; }
  else if (mood === "hiss") { way = Math.atan2(him.y - b.y, him.x - b.x); want = far > g.chase.stops ? pace.hiss : 0; hold.open = 0.32 + 0.1 * Math.sin(t * 5); }
  else if (mood === "walk" || mood === "away" || mood === "swim") { const dx = b.goal[0] - b.x, dy = b.goal[1] - b.y, d = Math.hypot(dx, dy); way = Math.atan2(dy, dx); want = mood === "away" ? (b.v > pace.away * 1.2 ? pace.young : pace.away) : mood === "swim" ? pace.swim : b.parent ? pace.walk * 1.6 : pace.walk; if (d < 0.3) { want = 0; b.until = Math.min(b.until, t + 0.2); } }
  else if (mood === "graze") { want = pace.graze; hold.yaw = 0.5 * Math.sin(t * 0.7 + b.still * 40); way = b.face + 0.35 * Math.sin(t * 0.23 + b.still * 50) * dt; hold.turns[1] += 0.1 * Math.sin(t * 6 + b.still * 9); }
  else if (mood === "heads") hold.yaw = Math.max(-1.2, Math.min(1.2, -wrap(Math.atan2(him.y - b.y, him.x - b.x) - b.face)));
  else hold.yaw = (mood === "sit" ? 0.4 : 0.9) * Math.sin(t * 0.5 + b.still * 60) * Math.sin(t * 0.21 + b.still * 30);
  const turn = wrap(way - b.face);
  b.face += Math.max(-TURNS * dt, Math.min(TURNS * dt, turn));
  b.v += ((Math.abs(turn) > 1.2 ? want * 0.25 : want) - b.v) * Math.min(1, dt * 5);
  if (b.v > 0.02) {
    const x = b.x + Math.cos(b.face) * b.v * dt, y = b.y + Math.sin(b.face) * b.v * dt;
    b.trod += b.v * dt;
    const looks = mood !== "file" && b.trod > LOOKS;
    if (looks) b.trod = 0;
    if (!looks || ground.fits(b.x + Math.cos(b.face) * AHEAD, b.y + Math.sin(b.face) * AHEAD, f.on)) { b.x = x; b.y = y; b.z = ground.height(x, y, f.on) ?? b.z; } else { b.trod = 1; b.v = 0; if (mood === "graze") b.face += 1.2 * dt; else if (mood !== "hiss") b.until = 0; }
    b.phase += b.v * dt * TAU / (STRIDE * b.size * (b.kind === "gosling" ? 0.55 : 1));
  }
  b.stride = afloat ? 0 : Math.min(1, b.v / 0.45);
  b.aloft = afloat;
  Object.assign(b, eased(b, hold, mood === "hiss" ? 7 : mood === "heads" ? 6 : 3, dt));
};
