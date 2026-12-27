import type { Bird, Fear, Flock, Habits, Him, Passer } from "./flock.ts";

/** What he rides, as a goose sees it: something that tips over, something of steel, or another animal. */
export type Mount = false | "light" | "heavy" | "horse";
/** What one peck does. Kinds of the event `pecked` are the first three. */
export type Bite = "peck" | "three in a row" | "off the ride" | "paint" | "hiss";
export type Told = (what: "honk" | "up" | "chased" | "scares" | Bite, x: number, y: number, at?: Passer) => void;
/** Who is angry and at whom: at him, or at somebody of the crowd. `stays`: how long he has not gone away. `last`: when one of them pecked. */
export interface Angry {
  who: Bird[];
  at: Passer | null;
  since: number;
  close: number;
  stays: number;
  last: number;
  pecks: number;
  told: boolean;
}
type Chase = NonNullable<Habits["chase"]>;

const HIGH = 2,
  DARTS = 0.32;
export const mountOf = (
  ride: string | boolean | null,
  { light, horse }: { light: readonly string[]; horse: readonly string[] },
): Mount =>
  !ride ? false : ride === true ? "heavy" : light.includes(ride) ? "light" : horse.includes(ride) ? "horse" : "heavy";
/** Steel and a horse feel nothing. On foot every third peck without a pause is one of three in a row, and from a bike with some speed on he falls. */
export const biteOf = (
  { throws }: Chase["peck"],
  { rides, speed }: Pick<Him, "rides" | "speed">,
  pecks: number,
): Bite =>
  rides === "heavy"
    ? "paint"
    : rides === "horse"
      ? "hiss"
      : rides && speed > throws
        ? "off the ride"
        : pecks % 3 === 0
          ? "three in a row"
          : "peck";
/** How far into its peck a bird is, from 1 when the neck darts out to 0 when it is back. */
export const darts = ({ bit }: Pick<Bird, "bit">, t: number): number => Math.max(0, 1 - (t - bit) / DARTS);
/** How fast she comes: she runs with open wings and only slows down before his feet. */
export const charge = ({ hiss, charge: runs }: Habits["pace"], far: number, stops: number): number =>
  far > stops ? Math.min(runs, hiss + (far - stops) * 12) : 0;
/** She runs to where a rider will be, not to where he is. */
export const meets = (
  b: Pick<Bird, "x" | "y">,
  { x, y, vx = 0, vy = 0 }: { x: number; y: number; vx?: number; vy?: number },
  runs: number,
): { x: number; y: number } => {
  const soon = Math.min(1.2, Math.hypot(x - b.x, y - b.y) / (runs + Math.hypot(vx, vy)));
  return { x: x + vx * soon, y: y + vy * soon };
};

const calms = (f: Flock, chase: Chase, t: number): void => {
  for (const b of f.angry?.who ?? [])
    if (b.mood === "hiss") {
      b.mood = "walk";
      b.goal = f.home.at;
      b.until = t + 9;
    }
  f.angry = null;
  f.close = 0;
  f.rests = t + chase.rests * (f.cold ? chase.cold : 1);
};
/** Whether one of them has had enough, whom she goes for, who helps her, and when she pecks. */
export const rages = (
  g: Habits,
  f: Flock,
  down: readonly Bird[],
  near: number,
  dt: number,
  t: number,
  him: Him,
  fear: Fear,
  told: Told,
): void => {
  const { chase, shy } = g;
  if (!chase || f.on === "water") return;
  const more = down.some((b) => b.family) ? chase.family : 1,
    here = !him.calm && him.lift < HIGH,
    back = f.grudge === "comes" && down.every((b) => b.mood !== "fly");
  f.close =
    here && near < shy.hisses * more * (him.rides === "light" ? chase.light : 1) && fear !== "fly" ? f.close + dt : 0;
  if (back && !(here && near < chase.gives * chase.family)) f.grudge = "had";
  if (!f.angry && (back || t > f.rests)) {
    const his = here && (f.grudge === "comes" ? back : f.close > chase.waits * (f.cold ? chase.cold : 1));
    const passer =
      his || f.grudge === "comes"
        ? undefined
        : f.adults.find((p) =>
            down.some((b) => b.mood === "graze" && !b.parent && Math.hypot(b.x - p.x, b.y - p.y) < chase.folk),
          );
    const at = his ? null : passer,
      goes = at ?? him;
    if (at !== undefined) {
      const who = down
        .filter((b) => !b.parent && b.mood !== "fly")
        .sort(
          (a, b) =>
            (at ? 0 : Number(b.family) - Number(a.family)) ||
            Math.hypot(a.x - goes.x, a.y - goes.y) - Math.hypot(b.x - goes.x, b.y - goes.y),
        )
        .slice(0, back && !at ? chase.joins.most : 1);
      if (who.length) {
        f.angry = { who, at, since: t, close: 0, stays: 0, last: -Infinity, pecks: 0, told: false };
        f.line = null;
        f.grudge = f.grudge === "comes" ? "had" : f.grudge;
        for (const b of who) b.mood = "hiss";
        told("honk", who[0].x, who[0].y);
      }
    }
  }
  const { angry } = f;
  if (!angry) return;
  angry.who = angry.who.filter((b) => b.mood === "hiss");
  const [first] = angry.who,
    { at } = angry,
    goes = at ?? him,
    off = (b: Bird): number => Math.hypot(b.x - goes.x, b.y - goes.y),
    far = angry.who.length ? Math.min(...angry.who.map(off)) : Infinity;
  if (
    !first ||
    t - Math.max(angry.since, angry.last) > (at ? chase.nips : chase.long * more) ||
    t - angry.since > chase.most ||
    far > chase.gives * more ||
    (!at && !here)
  ) {
    calms(f, chase, t);
    return;
  }
  if (at) {
    if (angry.told) return;
    at.shy = { x: first.x, y: first.y, dx: Math.cos(first.face), dy: Math.sin(first.face), left: 0.6 };
    if (far < chase.scares) {
      angry.told = true;
      told("scares", first.x, first.y, at);
    }
    return;
  }
  if (far < chase.joins.near) {
    angry.close += dt;
    angry.stays += dt;
  }
  if (!angry.told && (angry.close > chase.counts || angry.pecks)) {
    angry.told = true;
    told("chased", first.x, first.y);
  }
  if (angry.stays > chase.joins.after && angry.who.length < chase.joins.most) {
    angry.stays = 0;
    const [next] = down
      .filter((b) => !b.parent && b.mood !== "fly" && b.mood !== "hiss" && off(b) < chase.gives)
      .sort((a, b) => off(a) - off(b));
    if (next) {
      next.mood = "hiss";
      angry.who.push(next);
      told("honk", next.x, next.y);
    }
  }
  if (him.lies) {
    angry.last = t;
    return;
  }
  if (t - angry.last < chase.peck.every || far > chase.peck.near) return;
  const b = angry.who.reduce((a, c) => (off(c) < off(a) ? c : a));
  angry.pecks += 1;
  angry.last = b.bit = t;
  told(biteOf(chase.peck, him, angry.pecks), b.x, b.y);
};
