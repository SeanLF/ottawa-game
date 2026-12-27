import { type Change, clash, type Clashing } from "../physics/clash.ts";
import type { Kick, Skid } from "../physics/skids.ts";
import { formOf } from "../physics/rides.ts";
import { meets, type Hull } from "../taking/pilot.ts";
import { leapt, under } from "../taking/ram.ts";
import raw from "./cars.json" with { type: "json" };

interface Spot {
  x: number;
  y: number;
}
/** A car that can be torn off its way, as whoever drives or parks it hands it out. `moves` puts it somewhere, `rests` gives it back where it stands now. */
export interface Slides {
  model: string;
  heavy: number;
  front: number;
  rear: number;
  wide: number;
  x: number;
  y: number;
  z: number;
  face: number;
  vx: number;
  vy: number;
  begins: () => void;
  moves: (x: number, y: number, face: number, vx: number, vy: number) => void;
  rests: () => void /** It is over an edge or in the water: where its middle of the road is now, and how it is turned, in scene metres. */;
  sinks: (
    at: Three,
    turn: readonly [number, number, number, number],
  ) => void /** It lies on the bottom, and nobody sees it any more. */;
  drowns: () => void;
}
type Three = readonly [number, number, number];
export type Other = Hull & { z: number };
interface Walker extends Spot {
  z: number;
}
export interface Site {
  slides: (box: object) => Slides | null;
  /** What drives or stands on wheels, and how heavy it is. */
  others: () => Iterable<Other>;
  heavy: (box: Other) => number;
  speed: (box: Other) => { vx: number; vy: number };
  world: {
    skids: (car: object, how: Skid, then: (lies: boolean, out: Float32Array, at: number) => void) => number | null;
    kicks: (slot: number, by: Kick) => void;
  };
  /** Who stands about and can jump, and whether there is room at a spot. */
  people: () => Iterable<Walker>;
  free: (x: number, y: number) => boolean;
  /** Two cars met at that speed. */
  met: (a: object, b: object, at: Spot, into: number) => void;
  /** How high the water is there, if there is any. */
  wet?: (x: number, y: number) => number | null;
  /** Whoever drives it gets out into the water. */
  leaves?: (box: object, at: Spot & { z: number }) => void;
  now: () => number;
}
interface Loose {
  of: Slides;
  slot: number;
  x: number;
  y: number;
  z: number;
  face: number;
  vx: number;
  vy: number;
  spin: number;
  deaf: number /** Since when it is in the water. */;
  wet: number | null /** Whoever drove it is out. */;
  empty: boolean;
}
const { least, moves, deaf, room, near, leaps } = raw,
  STOREY = 2,
  AHEAD = 0.25,
  /** Leaning more than this it is no longer on a road. */ LEVEL = 0.995,
  /** So long the driver needs to get out. */ OUTS = 2.5,
  BESIDE = 1.1;
/** A car as a stiff body: its middle is not where it is drawn from. */
export const bodyOf = (
  {
    x,
    y,
    face,
    vx,
    vy,
    front,
    rear,
    wide,
  }: Spot & { face: number; vx: number; vy: number; front: number; rear: number; wide: number },
  kilos: number,
  spin = 0,
): Clashing => {
  const mid = (front + rear) / 2;
  return { x: x + Math.cos(face) * mid, y: y + Math.sin(face) * mid, vx, vy, spin, kilos, long: front - rear, wide };
};
/** Where the skin of a car is touched: `n` is the way out of it, `at` how far ahead of its middle. */
export const spotOf = ({ x, y, dx, dy, front, rear, wide }: Hull, n: Spot & { at: number }): Spot => {
  const on = Math.max(rear, Math.min(front, n.at)),
    aside = (n.y * dx - n.x * dy) * (wide / 2);
  return { x: x + dx * on - dy * aside, y: y + dy * on + dx * aside };
};
/** Whether a blow is worth tearing a car off its way. */
const isMoved = ({ vx, vy, spin }: Change, { long }: Pick<Clashing, "long">): boolean =>
  Math.hypot(vx, vy) + Math.abs(spin) * long * 0.25 > moves;
/** Cars that a crash has torn off their way. Each slides in the physics; this keeps who they are, and passes blows on from one to the next. */
export const crashing = (site: Site) => {
  const loose = new Map<object, Loose>();
  const gives = (box: object, by: Change): boolean => {
    const had = loose.get(box),
      of = had?.of ?? site.slides(box);
    if (!of) return false;
    if (had) {
      had.vx += by.vx;
      had.vy += by.vy;
      had.spin += by.spin;
      had.deaf = site.now() + deaf;
      site.world.kicks(had.slot, { vx: by.vx, vz: -by.vy, spin: by.spin });
      return true;
    }
    const { x, y, z, face } = of,
      one: Loose = {
        of,
        slot: -1,
        x,
        y,
        z,
        face,
        vx: of.vx + by.vx,
        vy: of.vy + by.vy,
        spin: by.spin,
        deaf: site.now() + deaf,
        wet: null,
        empty: false,
      };
    const slot = site.world.skids(
      box,
      {
        hull: { form: formOf(of.model), front: of.front, rear: of.rear, wide: of.wide },
        at: [x, z, -y],
        turn: face,
        kilos: of.heavy,
        speed: [one.vx, -one.vy],
        spin: one.spin,
      },
      (lies, out, at) => {
        const next = 2 * Math.atan2(out[at + 4], out[at + 6]);
        Object.assign(one, {
          x: out[at],
          y: -out[at + 2],
          z: out[at + 1],
          face: next,
          vx: out[at + 7],
          vy: -out[at + 8],
        });
        const sea = site.wet?.(one.x, one.y) ?? null,
          [a, b, c, d] = [out[at + 3], out[at + 4], out[at + 5], out[at + 6]];
        if (sea !== null && one.z < sea + 0.3) one.wet ??= site.now();
        if (one.wet !== null || 1 - 2 * (a * a + c * c) < LEVEL) of.sinks([one.x, one.z, -one.y], [a, b, c, d]);
        else of.moves(one.x, one.y, next, one.vx, one.vy);
        if (one.wet !== null && !one.empty && sea !== null && site.now() - one.wet > OUTS) {
          one.empty = true;
          const aside = of.wide / 2 + BESIDE;
          site.leaves?.(box, { x: one.x - Math.sin(next) * aside, y: one.y + Math.cos(next) * aside, z: sea });
        }
        if (lies) {
          loose.delete(box);
          if (one.wet === null) of.rests();
          else of.drowns();
        }
      },
    );
    if (slot === null) return false;
    one.slot = slot;
    of.begins();
    loose.set(box, one);
    return true;
  };
  const jumps = (one: Loose): void => {
    const speed = Math.hypot(one.vx, one.vy);
    if (speed < leaps) return;
    const way = Math.atan2(one.vy, one.vx),
      at = { x: one.x, y: one.y, face: way },
      turned = Math.abs(Math.sin(one.face - way)),
      wide = one.of.wide + (one.of.front - one.of.rear - one.of.wide) * turned,
      body = { front: (one.of.front - one.of.rear) / 2, rear: 0, wide };
    for (const p of site.people()) {
      if (
        Math.abs(p.x - one.x) + Math.abs(p.y - one.y) > near + speed ||
        Math.abs(p.z - one.z) > STOREY ||
        !under(at, body, speed * AHEAD, p)
      )
        continue;
      const to = leapt(at, body, p);
      if (site.free(to.x, to.y)) Object.assign(p, to);
    }
  };
  /** A sliding car meets one that still drives or stands. Two that slide meet in the physics. */
  const passes = (box: object, one: Loose): void => {
    if (site.now() < one.deaf) return;
    for (const other of site.others()) {
      if (
        other === box ||
        loose.has(other) ||
        Math.abs(other.x - one.x) > near ||
        Math.abs(other.y - one.y) > near ||
        Math.abs(other.z - one.z) > STOREY
      )
        continue;
      const size = one.of,
        touch = meets(one, one.face, size, other, room);
      if (!touch) continue;
      const at = spotOf(other, touch),
        kilos = site.heavy(other),
        face = Math.atan2(other.dy, other.dx),
        a = bodyOf({ ...size, x: one.x, y: one.y, face: one.face, vx: one.vx, vy: one.vy }, size.heavy, one.spin),
        b = bodyOf(
          {
            x: other.x,
            y: other.y,
            face,
            front: other.front,
            rear: other.rear,
            wide: other.wide,
            ...site.speed(other),
          },
          kilos,
        );
      const r = clash(a, b, at, touch);
      if (r.into < least / 2) continue;
      if (isMoved(r.b, b)) gives(other, r.b);
      gives(box, r.a);
      site.met(box, other, at, r.into);
      return;
    }
  };
  return {
    has: (box: object): boolean => loose.has(box),
    /** It was hit just now, and is about to move away. */
    fresh: (box: object): boolean => (loose.get(box)?.deaf ?? -Infinity) > site.now(),
    all: (): ReadonlyMap<object, Loose> => loose,
    /** What he drives runs into one of them: `n` is the way from it to him. Gives what the blow does to him, or null when they only lean on each other or nobody can move it. */
    met: (box: Other, him: Clashing, at: Spot, n: Spot): Change | null => {
      const one = loose.get(box),
        of = one ? { ...one.of, ...one } : site.slides(box);
      if (!of || (one && site.now() < one.deaf)) return null;
      const b = bodyOf(of, one?.of.heavy ?? of.heavy, one?.spin ?? 0),
        r = clash(him, b, at, n);
      if (r.into < least || (!one && !isMoved(r.b, b)) || !gives(box, r.b)) return null;
      return r.a;
    },
    /** Something loose rolls into a car, or the car drives onto it: `n` is the way from the car to that thing. Gives what the blow does to the thing, or null when they only touch. */
    strikes: (box: Other, thing: Clashing, at: Spot, n: Spot, softest: number): { by: Change; into: number } | null => {
      const one = loose.get(box),
        size = one ? { ...one.of, ...one } : { ...box, face: Math.atan2(box.dy, box.dx), ...site.speed(box) },
        b = bodyOf(size, one?.of.heavy ?? site.heavy(box), one?.spin ?? 0),
        r = clash(thing, b, at, n);
      if (r.into < softest) return null;
      if (isMoved(r.b, b)) gives(box, r.b);
      site.met(thing, box, at, r.into);
      return { by: r.a, into: r.into };
    },
    step: (): void => {
      for (const [box, one] of [...loose]) {
        jumps(one);
        if (loose.has(box)) passes(box, one);
      }
    },
  };
};
export type Crashing = ReturnType<typeof crashing>;
