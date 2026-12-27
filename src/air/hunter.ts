import { z } from "zod";
import raw from "./hunter.json" with { type: "json" };
import { GRAVE } from "../taking/grave.ts";

const much = z.number().positive();
export const hunter = z
  .strictObject({
    why: z.string(),
    leaves: much.int(),
    begins: much,
    from: much,
    again: much,
    speed: much,
    pulls: much,
    climbs: much,
    yaw: much,
    ring: much,
    round: much,
    low: much,
    high: much,
    breathes: much,
    over: much,
    eyes: much,
    keeps: much,
    step: much,
    hits: much.int(),
    lands: z.tuple([much, much]),
    stays: much,
    gone: much,
    grave: much.min(70),
  })
  .refine((h) => h.low < h.high, "it circles between low and high")
  .parse(raw);
interface Spot {
  x: number;
  y: number;
}
/** `comes` and `circles` while it is after him, `home` when nobody needs it any more, `hurt` from the last hit until it stands on the ground. */
type Does = "comes" | "circles" | "home" | "hurt" | "landed";
interface Heli extends Spot {
  z: number;
  vx: number;
  vy: number;
  up: number;
  face: number;
  does: Does;
  since: number;
  hits: number /** When it last saw him, and where. */;
  saw: number;
  last: Spot /** Where it lands. */;
  pad: Spot | null;
}
/** `since`: from when on he has had enough leaves; `next`: before that no other one comes. */
export interface Hunt {
  since: number | null;
  next: number;
  heli: Heli | null;
}
export const NONE: Hunt = { since: null, next: -Infinity, heli: null };
export interface Him extends Spot {
  z: number;
  leaves: number /** Under a roof, a bridge or in a house. */;
  covered: boolean /** The share of the distance from which he is noticed. */;
  seen: number;
}
export interface City {
  /** The highest thing at a place, from the sea up. */ top: (
    x: number,
    y: number,
  ) => number /** Room to land, on dry ground. */;
  open: (x: number, y: number) => boolean;
}
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)),
  TALL = 1.4,
  NEAR = 6;
/** Whether nothing stands between it and him. */
export const clear = (h: Spot & { z: number }, him: Spot & { z: number }, top: City["top"]): boolean => {
  const far = Math.hypot(h.x - him.x, h.y - him.y),
    n = Math.max(1, Math.ceil(far / hunter.step));
  for (let k = 1; k < n; k += 1) {
    const s = k / n;
    if (
      far * s > NEAR / 2 &&
      top(him.x + (h.x - him.x) * s, him.y + (h.y - him.y) * s) > him.z + TALL + (h.z - him.z - TALL) * s
    )
      return false;
  }
  return true;
};
const sees = (h: Heli, him: Him, { top }: City): boolean =>
  !him.covered && Math.hypot(h.x - him.x, h.y - him.y, h.z - him.z) < hunter.eyes * him.seen && clear(h, him, top);
/** A place to land on the side away from him, the nearest first. */
const pad = (h: Spot, him: Spot, open: City["open"]): Spot | null => {
  const way = Math.atan2(h.y - him.y, h.x - him.x),
    [from, to] = hunter.lands;
  for (let far = from; far <= to; far += 30)
    for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
      const x = him.x + Math.cos(way + off) * far,
        y = him.y + Math.sin(way + off) * far;
      if (
        Math.hypot(x - GRAVE.x, y - GRAVE.y) > hunter.grave + 20 &&
        [
          [0, 0],
          [7, 0],
          [-7, 0],
          [0, 7],
          [0, -7],
        ].every(([a, b]) => open(x + a, y + b))
      )
        return { x, y };
    }
  return null;
};
const flies = (h: Heli, to: Spot & { z: number }, pace: number, look: number | null, dt: number): Heli => {
  const dx = to.x - h.x,
    dy = to.y - h.y,
    far = Math.hypot(dx, dy) || 1,
    v = Math.min(pace, Math.sqrt(2 * hunter.pulls * 0.6 * far)),
    ax = (dx / far) * v - h.vx,
    ay = (dy / far) * v - h.vy,
    pull = Math.min(1, (hunter.pulls * dt) / (Math.hypot(ax, ay) || 1));
  let vx = h.vx + ax * pull,
    vy = h.vy + ay * pull,
    x = h.x + vx * dt,
    y = h.y + vy * dt;
  const off = Math.hypot(x - GRAVE.x, y - GRAVE.y);
  if (off < hunter.grave) {
    const c = (x - GRAVE.x) / (off || 1),
      s = (y - GRAVE.y) / (off || 1),
      into = Math.min(0, vx * c + vy * s);
    vx -= c * into;
    vy -= s * into;
    x = GRAVE.x + c * hunter.grave;
    y = GRAVE.y + s * hunter.grave;
  }
  const up = h.up + (clamp((to.z - h.z) * 0.6, -hunter.climbs, hunter.climbs) - h.up) * (1 - Math.exp(-1.5 * dt)),
    fast = Math.hypot(vx, vy),
    way = look ?? (fast > 3 ? Math.atan2(vy, vx) : h.face);
  return {
    ...h,
    x,
    y,
    z: h.z + up * dt,
    vx,
    vy,
    up,
    face: wrap(h.face + clamp(wrap(way - h.face), -hunter.yaw * dt, hunter.yaw * dt)),
  };
};
/** The next moment. `random` says from which side it comes. */
export const hunts = (
  was: Hunt,
  him: Him,
  city: City,
  t: number,
  dt: number,
  random: () => number,
): { hunt: Hunt; sees: boolean; came: boolean } => {
  const wanted = him.leaves >= hunter.leaves,
    since = wanted ? (was.since ?? t) : null,
    h = was.heli;
  if (!h) {
    if (since === null || him.covered || t - since < hunter.begins || t < was.next)
      return { hunt: { ...was, since }, sees: false, came: false };
    const a = random() * 2 * Math.PI,
      x = him.x + Math.cos(a) * hunter.from,
      y = him.y + Math.sin(a) * hunter.from,
      toward = wrap(a + Math.PI);
    return {
      hunt: {
        ...was,
        since,
        heli: {
          x,
          y,
          z: Math.max(him.z, city.top(him.x, him.y)) + hunter.high,
          vx: Math.cos(toward) * hunter.speed,
          vy: Math.sin(toward) * hunter.speed,
          up: 0,
          face: toward,
          does: "comes",
          since: t,
          hits: 0,
          saw: -Infinity,
          last: { x: him.x, y: him.y },
          pad: null,
        },
      },
      sees: false,
      came: false,
    };
  }
  const far = Math.hypot(h.x - him.x, h.y - him.y),
    away = Math.atan2(h.y - him.y, h.x - him.x),
    over = Math.max(city.top(h.x, h.y), city.top(h.x + h.vx * 1.5, h.y + h.vy * 1.5));
  if (h.does === "landed")
    return {
      hunt:
        t - h.since > hunter.stays && far > hunter.eyes
          ? { since, next: t + hunter.again, heli: null }
          : { ...was, since },
      sees: false,
      came: false,
    };
  if (h.does === "hurt") {
    const to = h.pad ?? { x: h.x + Math.cos(away) * 400, y: h.y + Math.sin(away) * 400 },
      left = Math.hypot(to.x - h.x, to.y - h.y),
      low = city.top(h.x, h.y),
      z = h.pad && left < 4 ? low - 1 : Math.max(over, city.top(to.x, to.y)) + Math.min(45, 8 + left * 0.25),
      next = flies(h, { ...to, z }, hunter.speed * 0.6, null, dt);
    const stands = h.pad !== null && left < 4 && next.z <= low + 0.05;
    return {
      hunt:
        !h.pad && far > hunter.gone
          ? { since, next: t + hunter.again, heli: null }
          : { ...was, since, heli: stands ? { ...next, z: low, vx: 0, vy: 0, up: 0, does: "landed", since: t } : next },
      sees: false,
      came: false,
    };
  }
  if (!wanted)
    return {
      hunt:
        far > hunter.gone
          ? { since, next: was.next, heli: null }
          : {
              ...was,
              since,
              heli: {
                ...flies(
                  h,
                  { x: h.x + Math.cos(away) * 500, y: h.y + Math.sin(away) * 500, z: over + hunter.high },
                  hunter.speed,
                  null,
                  dt,
                ),
                does: "home",
              },
            },
      sees: false,
      came: false,
    };
  const eyes = sees(h, him, city),
    saw = eyes ? t : h.saw,
    knows = t - saw < hunter.keeps,
    last = eyes || knows ? { x: him.x, y: him.y } : h.last,
    off = Math.hypot(h.x - last.x, h.y - last.y),
    round = Math.atan2(h.y - last.y, h.x - last.x) + (off < hunter.ring * 2 ? Math.max(0.5, hunter.round * 2) : 0),
    wide = hunter.ring * (knows ? 1 : 1.6);
  const z =
    Math.max(over, city.top(last.x, last.y), Math.min(him.z, hunter.over + city.top(last.x, last.y))) +
    (hunter.low + hunter.high) / 2 +
    ((hunter.high - hunter.low) / 2) * Math.sin(t * hunter.breathes);
  const near = off < hunter.ring * 2,
    next = flies(
      h,
      { x: last.x + Math.cos(round) * wide, y: last.y + Math.sin(round) * wide, z },
      hunter.speed,
      near ? Math.atan2(last.y - h.y, last.x - h.x) + 0.9 : null,
      dt,
    );
  return {
    hunt: { ...was, since, heli: { ...next, saw, last, does: near || h.does === "circles" ? "circles" : "comes" } },
    sees: knows,
    came: h.does === "comes" && near,
  };
};
/** A shot has met it. */
export const hit = (was: Hunt, him: Spot, { open }: Pick<City, "open">, t: number): Hunt => {
  const h = was.heli;
  if (!h || h.does === "hurt" || h.does === "landed") return was;
  return {
    ...was,
    heli:
      h.hits + 1 < hunter.hits
        ? { ...h, hits: h.hits + 1 }
        : { ...h, hits: h.hits + 1, does: "hurt", since: t, pad: pad(h, him, open) },
  };
};
