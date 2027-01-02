import { me, uni } from "../../base/core/runtime-globals.ts";
import { note, see } from "../../base/core/ui-store.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Person } from "../../life/people/person.ts";
import { utters } from "../../life/people/speech.ts";
import { CELL, heads } from "../../place/buildings/interiors/escape-routes.ts";
import { panic } from "../../place/buildings/interiors/panic.ts";
import type { Door } from "../../place/buildings/interiors/plan.ts";
import type { Part } from "../games/zombies/gun-state.ts";
import { type Field, field } from "../games/zombies/pathfinding-field.ts";
import { isArm } from "../melee/blades.ts";
import type { Chase, Force } from "./foot-pursuit.ts";
import type { Site } from "./index.ts";
import type { Him, officers } from "./officers.ts";
import { due, type Post, type Siege, siege, watched } from "./siege.ts";
import type { whistle } from "./sounds.ts";

type Officers = Awaited<ReturnType<typeof officers>>;
const REACH = 40,
  MOVED = 1,
  SPEAKS = 3200,
  NEAREST = 9,
  STEP = 0.1,
  COMES: readonly Force[] = Array.from({ length: 5 }, () => ({ foot: siege.pair, horse: 0 }));
const NOTHING: ReturnType<Officers["step"]> = { seen: false, held: null, floored: false, arrows: [], hits: [] };
export const raid = (site: Site, rules: Chase, sound: ReturnType<typeof whistle>) => {
  const all = new WeakMap<Folk, { made: Officers | null }>();
  let now: Siege | null = null,
    door: Door | null = null,
    made: Officers | null = null,
    last = -Infinity,
    told = -Infinity,
    asked = -Infinity,
    turn = 0,
    map: Field | null = null;
  const way = (x: number, y: number): number | null => {
    const known = panic.known();
    if (!known) return null;
    if (!map || Math.hypot(map.x - me.x, map.y - me.y) > MOVED)
      map = field(known.open, me.x, me.y, REACH, CELL, REACH * 3);
    return heads({ field: map, open: known.open }, x, y);
  };
  const enters = (on: number): { x: number; y: number; z: number; face: number } | null => {
    const s = now,
      t = uni.uT.value,
      ways = panic.known()?.ways ?? [];
    if (!s || !due(t, { since: s.since, last, on })) return null;
    const far = (w: (typeof ways)[number]): number => {
        const off = w.field.far(me.x, me.y);
        return off < NEAREST ? off + REACH * 3 : off;
      },
      best = ways.filter((w) => w.field.far(me.x, me.y) < Infinity).sort((a, b) => far(a) - far(b))[0];
    if (!best) return null;
    const {
      at: [ax, ay],
      out: [bx, by],
    } = best;
    let u = 1;
    while (u > 0 && s.house.ground(ax + (bx - ax) * u, ay + (by - ay) * u, s.floor) !== s.floor) u -= STEP;
    u = Math.max(0, u);
    last = t;
    return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, z: s.floor, face: Math.atan2(ay - by, ax - bx) };
  };
  const asks = (p: Person): void => {
    const t = uni.uT.value;
    if (t - asked < siege.after) return;
    asked = t;
    note({ symbol: "bubble.left.fill", says: siege.asks }, SPEAKS);
    utters(p, siege.asks, t);
  };
  const brings = ({ crowd, house: { scene } }: Siege): void => {
    if (!crowd) return;
    const had = all.get(crowd);
    if (had) {
      made = had.made;
      return;
    }
    const one: { made: Officers | null } = { made: null };
    all.set(crowd, one);
    import("./officers.ts")
      .then((m) =>
        m.officers(
          {
            ...site,
            view: site.view && { ...site.view, scene },
            free: (x, y) => panic.known()?.open(x, y) ?? false,
            crowd: () => crowd,
            fallen: (p) => panic.of(p)?.does === "hit",
            serves: () => false,
            room: { enters, way, asks },
          },
          rules,
          COMES,
          sound,
        ),
      )
      .then((got) => {
        one.made = got;
      })
      .catch((e: unknown) => {
        all.delete(crowd);
        console.warn("nobody comes in", String(e));
      });
  };
  const leaves = (): void => {
    made?.step(0, 0, false, 0);
    made = null;
    map = null;
    last = -Infinity;
    panic.guarded(null);
  };
  return {
    door: (s: Siege | null): Post | null => {
      if (!s) {
        door = null;
        return null;
      }
      door = watched(s.house.plan.doors, me, door);
      if (!door) return null;
      const [x, y] = s.house.outside(s.house.nearest(door.at[0], door.at[1]), 0);
      return { x, y, out: Math.atan2(door.out[1], door.out[0]) };
    },
    speaks: (at: Post | null, s: Siege | null, hurt: boolean): void => {
      if (!at || !s || told === s.since || Math.hypot(at.x - me.x, at.y - me.y) > siege.calls) return;
      told = s.since;
      const lines = hurt ? siege.plain : siege.says,
        says = lines[turn % lines.length],
        who = site
          .crowd()
          ?.people.find(
            (p) =>
              Math.hypot(p.x - at.x, p.y - at.y) < siege.rider + 1 && site.crowd()?.parts.get(p)?.habit === "officer",
          );
      turn += 1;
      note({ symbol: "bubble.left.fill", says }, SPEAKS);
      if (who) utters(who, says, uni.uT.value);
    },
    step: (dt: number, count: number, s: Siege | null, speed: number, him: Him): ReturnType<Officers["step"]> => {
      if (now && (!s || s.crowd !== now.crowd)) leaves();
      now = s;
      if (!s) return NOTHING;
      panic.readies(s.house, s.floor);
      if (!made) {
        if (uni.uT.value - s.since > siege.after / 2) brings(s);
        return NOTHING;
      }
      panic.guarded(made);
      return made.step(dt, count, true, speed, { ...him, holds: isArm(see("hand")) });
    },
    is: (p: Person): boolean => made?.is(p) ?? false,
    hurt: (p: Person, part: Part, much?: number): boolean => made?.hurt(p, part, much) ?? true,
    down: (p: Person): void => made?.down(p),
  };
};
