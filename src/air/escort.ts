import { z } from "zod";
import raw from "./escort.json" with { type: "json" };

const much = z.number().positive(),
  place = z.tuple([z.number(), z.number()]);
export const escort = z
  .strictObject({
    why: z.string(),
    kinds: z.array(z.strictObject({ kind: z.number().int().min(0), shoots: z.boolean() })).min(1),
    begins: much,
    from: much,
    leaves: much.int(),
    warns: much,
    repeats: much,
    burst: much,
    again: much,
    wear: much.max(0.34),
    dodges: much.max(1),
    obeys: much,
    low: much,
    loses: much,
    side: much,
    ahead: much,
    tail: much,
    over: much,
    floor: much,
    gone: much,
    closes: much,
    pulls: much,
    rocks: much,
    hill: place,
    quiet: much.min(3000),
    downtown: z.tuple([z.number(), z.number(), z.number(), z.number()]),
    port: much,
  })
  .parse(raw);
/** `comes` until they are beside him, then `first` and `last` for the two warnings, `burst` past his nose, `hits`, and `home` when they have lost him, he is down or it is over. */
type Phase = "none" | "waits" | "comes" | "first" | "last" | "burst" | "hits" | "home";
export interface Escort {
  phase: Phase /** Since when it is this phase, without the time in which he obeyed. */;
  since: number /** For how long he has been low. */;
  low: number /** When they last fired, and last spoke. */;
  fired: number;
  spoke: number;
}
export const NONE: Escort = { phase: "none", since: 0, low: 0, fired: -Infinity, spoke: -Infinity };
interface Spot {
  x: number;
  y: number;
}
export interface Flown extends Spot {
  /** In the air with something that they come for. */ up: boolean;
  shoots: boolean /** Over the ground. */;
  lift: number /** How hard he turns, from 0 to 1. */;
  turns: number /** His nose is on the airport and it comes nearer. */;
  obeys: boolean /** Its engine is dead already. */;
  dead: boolean /** They have reached him. */;
  beside: boolean;
}
export type Says = "follow" | "last" | "warned" | "lost";
export const mayFire = (
  { x, y }: Spot,
  { hill: [hx, hy], quiet, downtown: [west, south, east, north] } = escort,
): boolean => Math.hypot(x - hx, y - hy) >= quiet && !(x >= west && x <= east && y >= south && y <= north);
/** The next moment. `fires`: past his nose, at him and beside it, or into his plane. */
export const escorts = (
  was: Escort,
  him: Flown,
  t: number,
  dt: number,
): { state: Escort; says: Says | null; fires: "past" | "miss" | "hit" | null } => {
  const to = (phase: Phase, more: Partial<Escort> = {}): Escort => ({ ...was, phase, since: t, ...more }),
    quiet = (state: Escort) => ({ state, says: null, fires: null });
  if (!him.up)
    return quiet(was.phase === "none" || was.phase === "waits" ? NONE : was.phase === "home" ? was : to("home"));
  if (was.phase === "none") return quiet({ ...NONE, phase: "waits", since: t });
  if (was.phase === "home") return quiet(was);
  if (was.phase === "waits") return quiet(t - was.since < escort.begins ? was : to("comes"));
  const low = him.lift < escort.low ? was.low + dt : 0,
    held =
      him.obeys && was.phase !== "comes"
        ? { ...was, low, since: was.since + dt, fired: Math.max(was.fired, t - escort.again + 1) }
        : { ...was, low },
    age = t - held.since;
  if (low >= escort.loses) return { state: to("home", { low }), says: "lost", fires: null };
  if (was.phase === "comes")
    return him.beside ? { state: to("first", { low, spoke: t }), says: "follow", fires: null } : quiet(held);
  if (!him.shoots || him.dead || him.obeys)
    return t - was.spoke > escort.repeats && !him.dead
      ? { state: { ...held, spoke: t }, says: "follow", fires: null }
      : quiet(held);
  if (was.phase === "first")
    return age < escort.warns ? quiet(held) : { state: to("last", { low, spoke: t }), says: "last", fires: null };
  if (!mayFire(him) || !him.beside) return quiet(held);
  if (was.phase === "last")
    return age < escort.warns ? quiet(held) : { state: to("burst", { low, fired: t }), says: null, fires: "past" };
  if (was.phase === "burst")
    return age < escort.burst + escort.again
      ? quiet(held)
      : { state: to("hits", { low, fired: t - escort.again }), says: "warned", fires: null };
  return t - was.fired < escort.again
    ? quiet(held)
    : { state: { ...held, fired: t }, says: null, fires: him.turns > escort.dodges ? "miss" : "hit" };
};
export interface Wing extends Spot {
  z: number;
  vx: number;
  vy: number;
  up: number;
  face: number;
  pitch: number;
  bank: number;
}
export interface Body extends Spot {
  z: number;
  face: number;
  vx: number;
  vy: number;
  up: number;
}
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  G = 9.81,
  EASES = 0.55,
  LEANS = 1.25;
/** The two of them behind him, out of his sight. */
export const arrive = (him: Body): Wing[] => {
  const c = Math.cos(him.face),
    s = Math.sin(him.face);
  return [1, -1].map((side) => ({
    x: him.x - c * escort.from - s * side * 300,
    y: him.y - s * escort.from + c * side * 300,
    z: him.z + 250,
    vx: him.vx,
    vy: him.vy,
    up: 0,
    face: him.face,
    pitch: 0,
    bank: 0,
  }));
};
/** Where one flies: on his left (1) or his right (-1), or behind him to shoot. */
export const slot = (him: Body, side: number, tails: boolean): Spot & { z: number } => {
  const c = Math.cos(him.face),
    s = Math.sin(him.face),
    back = tails ? escort.tail : -escort.ahead,
    off = tails ? 0 : side * escort.side;
  return { x: him.x - c * back - s * off, y: him.y - s * back + c * off, z: him.z + (tails ? 12 : escort.over) };
};
/** One of them for one step: it flies as he flies, and as much faster as it is away from its place. */
export const flown = (
  w: Wing,
  to: Spot & { z: number },
  him: Pick<Body, "vx" | "vy" | "up">,
  floor: number,
  dt: number,
): Wing => {
  const dx = to.x - w.x,
    dy = to.y - w.y,
    dz = Math.max(to.z, floor) - w.z,
    far = Math.hypot(dx, dy, dz) || 1,
    more = Math.min(escort.closes, far * EASES) / far;
  const ax = him.vx + dx * more - w.vx,
    ay = him.vy + dy * more - w.vy,
    az = him.up + dz * more - w.up,
    pull = Math.min(1 - Math.exp(-6 * dt), (escort.pulls * dt) / (Math.hypot(ax, ay, az) || 1));
  const vx = w.vx + ax * pull,
    vy = w.vy + ay * pull,
    up = w.up + az * pull,
    fast = Math.hypot(vx, vy),
    way = fast > 20 ? Math.atan2(vy, vx) : w.face,
    turn = dt > 0 ? wrap(way - w.face) / dt : 0,
    soft = 1 - Math.exp(-2.5 * dt);
  return {
    x: w.x + vx * dt,
    y: w.y + vy * dt,
    z: Math.max(floor - 20, w.z + up * dt),
    vx,
    vy,
    up,
    face: wrap(w.face + wrap(way - w.face) * (1 - Math.exp(-6 * dt))),
    pitch: w.pitch + (Math.atan2(up, Math.max(30, fast)) - w.pitch) * soft,
    bank: w.bank + (Math.max(-LEANS, Math.min(LEANS, Math.atan((-turn * fast) / G))) - w.bank) * soft,
  };
};
