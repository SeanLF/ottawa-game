import { z } from "zod";
import raw from "./powers.json" with { type: "json" };

const much = z.number().positive(),
  of = <K extends string>(...keys: K[]) =>
    z.strictObject(Object.fromEntries(keys.map((k) => [k, much])) as Record<K, typeof much>);
export const rules = z
  .strictObject({
    why: z.string(),
    quiet: much,
    told: z.array(z.strictObject({ says: z.string().min(1), action: z.string() })),
    floats: of("rises", "sinks", "eases", "high", "pace"),
    walls: of("pace", "thick", "clear", "step", "drop"),
    lifts: of("takes", "over", "pace", "ahead"),
    sneezes: of("builds", "bent", "rests", "far", "wide", "holds", "speed", "back"),
  })
  .parse(raw);
interface Spot {
  x: number;
  y: number;
}
/** What the powers of a toddler are doing now. */
export const powers: {
  /** How fast it rises while it floats, in m/s. */ up: number /** From 0 to 1, how much it giggles. */;
  giggles: number /** Seconds since the sneeze began, or null. */;
  sneeze: number | null /** It holds a car over its head. */;
  holds: boolean /** What the sneeze blows at. */;
  blows: ((from: Spot, look: number) => void) | null;
} = { up: 0, giggles: 0, sneeze: null, holds: false, blows: null };
/** How fast it rises after `dt`: up while it giggles and is not too high, and down like a balloon after. */
export const floated = (up: number, high: number, giggles: boolean, dt: number): number => {
  const { rises, sinks, eases, high: top } = rules.floats,
    wish = giggles ? rises * Math.min(1, Math.max(0, top - high)) : -sinks;
  return up + (wish - up) * (1 - Math.exp(-eases * dt));
};
/** How many metres on it comes out of the house in its way, or null when it cannot: too thick, or nowhere to stand behind it. `walled` says where a house stands and `ground` how high the ground is, null where nobody can stand. */
export const through = (
  walled: (x: number, y: number) => boolean,
  ground: (x: number, y: number) => number | null,
  { x, y }: Spot,
  way: number,
): number | null => {
  const { thick, clear, step, drop } = rules.walls,
    dx = Math.cos(way),
    dy = Math.sin(way),
    from = ground(x, y);
  let free = 0;
  for (let far = step; far <= thick + clear; far += step) {
    const a = x + dx * far,
      b = y + dy * far;
    free = walled(a, b) ? 0 : free + step;
    if (free < clear || far - free <= 0) continue;
    const z = ground(a, b);
    return z === null || from === null || Math.abs(z - from) > drop ? null : far - clear / 2;
  }
  return null;
};
/** What the sneeze reaches, nearest first, with how fast it is when it arrives. */
export const blown = <T extends Spot>(
  all: readonly T[],
  from: Spot,
  look: number,
): { thing: T; far: number; way: number; speed: number }[] => {
  const { far: reach, wide, speed } = rules.sneezes;
  return all
    .map((thing) => ({
      thing,
      far: Math.hypot(thing.x - from.x, thing.y - from.y),
      way: Math.atan2(thing.y - from.y, thing.x - from.x),
    }))
    .filter(
      ({ far, way }) =>
        far < reach && (far < 0.6 || Math.abs(Math.atan2(Math.sin(way - look), Math.cos(way - look))) < wide),
    )
    .sort((a, b) => a.far - b.far)
    .map((o) => ({ ...o, speed: speed * (1 - (0.6 * o.far) / reach) }));
};
const eased = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
/** The breath before the sneeze and the sneeze itself, each from 0 to 1, `t` seconds after it began. */
export const sneezing = (t: number | null): { ah: number; choo: number } => {
  const { builds, bent } = rules.sneezes;
  return t === null
    ? { ah: 0, choo: 0 }
    : {
        ah: eased(t / (builds * 0.7)) * (1 - eased((t - builds - bent) / 0.4)),
        choo: eased((t - builds) / 0.09) * (1 - eased((t - builds - bent) / 0.4)),
      };
};
/** The key for it. While it sneezes nothing new begins, and under a car it does not. */
export const sneezes = (): void => {
  if (powers.sneeze === null && !powers.holds) powers.sneeze = 0;
};
/** Goes on with the sneeze. True in the moment in which it comes. */
export const sneezed = (dt: number): boolean => {
  const { builds, bent, rests } = rules.sneezes;
  if (powers.sneeze === null) return false;
  const was = powers.sneeze,
    now = was + dt;
  powers.sneeze = now > builds + bent + rests ? null : now;
  return was < builds && now >= builds;
};
export const still = (): void => {
  powers.up = powers.giggles = 0;
  powers.sneeze = null;
};
