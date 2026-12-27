import { Matrix4, Quaternion, Vector3 } from "three";
import { hallowed } from "../planes/alone.ts";
import { powers, rules } from "../player/powers.ts";
import type { Parked } from "../traffic/traffic.ts";
import { beside, type Spot } from "./taking.ts";

type Stood = Spot & { z: number; face: number };
interface Shape {
  front: number;
  rear: number;
  wide: number;
}
interface Yarded extends Stood {
  model: string;
  paint: string;
  take: () => void;
}
interface Street {
  parked: readonly Parked[];
  rides: readonly Spot[];
  make: (model: string) => Shape | undefined;
  park: (at: Stood & { model: string; paint: string }, his: boolean) => Parked | null;
  lifts: (one: Parked) => { at: (m: Matrix4) => void; down: (to: Stood) => void } | null;
}
export interface Yard {
  street: () => Street | null;
  yard: (x: number, y: number, far: number) => Yarded | null;
  free: (x: number, y: number) => boolean;
  ground: (x: number, y: number) => number | null;
  people: () => readonly Spot[];
  may: (model: string) => boolean;
  stays: (one: Parked) => void;
}
interface Held {
  car: Shape;
  one: Parked;
  moves: NonNullable<ReturnType<Street["lifts"]>>;
  from: Stood;
  to: Stood | null;
  t: number;
}
/** How near a body has to be for its hands, how far the floor of a car is over the road, how much room people and other cars keep, and how high its hands are for its size. */
const USUAL: Shape = { front: 2.2, rear: -2.2, wide: 1.8 },
  REACH = 1.5,
  FLOOR = 0.24,
  APART = 1.3,
  HANDS = 1.68,
  UP = new Vector3(0, 1, 0),
  FORE = new Vector3(0, 0, 1);
const eased = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
/** Where a car goes that he puts down: before him, pointing where he looks, with its tail clear of him. */
export const before = (him: Spot & { face: number }, { rear }: Shape): Spot & { face: number } => {
  const far = rules.lifts.ahead - rear;
  return { x: him.x + Math.cos(him.face) * far, y: him.y + Math.sin(him.face) * far, face: him.face };
};
/** Whether a car has room there: no wall, no post, nobody and no other car. */
export const fitted = (
  { x, y, face }: Spot & { face: number },
  { front, rear, wide }: Shape,
  free: (x: number, y: number) => boolean,
  people: readonly Spot[],
  cars: readonly Spot[],
): boolean => {
  const c = Math.cos(face),
    s = Math.sin(face),
    middle = (front + rear) / 2,
    off = (p: Spot): [number, number] => [(p.x - x) * c + (p.y - y) * s, (p.y - y) * c - (p.x - x) * s];
  for (const a of [front, middle, rear])
    for (const b of [-0.5, 0, 0.5]) if (!free(x + c * a - s * b * wide, y + s * a + c * b * wide)) return false;
  return (
    !people.some((p) => {
      const [a, b] = off(p);
      return a < front + APART && a > rear - APART / 2 && Math.abs(b) < wide / 2 + APART / 2;
    }) &&
    !cars.some((p) => {
      const [a, b] = off(p);
      return Math.abs(a - middle) < front - rear + 0.4 && Math.abs(b) < wide + 0.3;
    })
  );
};
/** A toddler lifts a parked car over its head and puts it down again. */
export const hoist = ({ street, yard, free, ground, people, may, stays }: Yard) => {
  let held: Held | null = null;
  const place = new Matrix4(),
    at = new Vector3(),
    way = new Quaternion(),
    tips = new Quaternion(),
    one = new Vector3(1, 1, 1);
  const near = (me: Spot): { says: string; lift: () => Parked | null } | null => {
    const town = street();
    if (!town || hallowed(me, rules.quiet)) return null;
    const far = (p: Stood, model: string): number => {
      const b = beside(p, Math.cos(p.face), Math.sin(p.face), town.make(model) ?? USUAL, me);
      return Math.hypot(b.x - me.x, b.y - me.y);
    };
    const stands = town.parked
      .filter((p) => p.car && may(p.model))
      .map((p) => ({ p, off: far(p, p.model) }))
      .filter(({ off }) => off < REACH)
      .sort((a, b) => a.off - b.off)[0];
    if (stands) return { says: stands.p.model, lift: () => stands.p };
    const other = yard(me.x, me.y, 5);
    return other && may(other.model) && far(other, other.model) < REACH
      ? {
          says: other.model,
          lift: () => {
            const { model, paint, x, y, z, face, take } = other,
              made = town.park({ model, paint, x, y, z, face }, true);
            if (made) take();
            return made;
          },
        }
      : null;
  };
  const lands = (to: Stood): void => {
    if (!held) return;
    const { moves, one: car } = held;
    held = null;
    powers.holds = false;
    moves.down(to);
    stays(car);
  };
  return {
    holds: (): boolean => held !== null,
    near,
    /** The key: up with the nearest, or down with what he holds. False when there is neither, and null when it has no room. */
    press: (him: Stood): boolean | null => {
      const town = street();
      if (held) {
        if (held.to || held.t < 1) return true;
        const spot = before(him, held.car),
          z = ground(spot.x, spot.y);
        if (
          z === null ||
          Math.abs(z - him.z) > 1 ||
          !town ||
          !fitted(spot, held.car, free, people(), [...town.rides, ...town.parked])
        )
          return null;
        held.to = { ...spot, z };
        held.t = 0;
        return true;
      }
      const found = near(him)?.lift(),
        moves = found && town?.lifts(found);
      if (!found || !moves || !town) return false;
      held = {
        car: town.make(found.model) ?? USUAL,
        one: found,
        moves,
        from: { x: found.x, y: found.y, z: found.z, face: found.face },
        to: null,
        t: 0,
      };
      powers.holds = true;
      return true;
    },
    /** `keeps` is false when he may not hold it any longer, as in a hall, by the hand of an officer or in another city: then it stands again where it stood. */
    step: (dt: number, him: Stood, tall: number, keeps: boolean, seconds: number): void => {
      if (!held) return;
      if (!keeps) {
        lands(held.from);
        return;
      }
      held.t += dt / rules.lifts.takes;
      const { car, from, to, t, moves } = held,
        k = eased(t),
        middle = (car.front + car.rear) / 2,
        high = him.z + HANDS * tall - FLOOR + rules.lifts.over,
        own = {
          x: him.x - Math.cos(him.face) * middle,
          y: him.y - Math.sin(him.face) * middle,
          z: high,
          face: him.face,
        },
        a = to ? own : from,
        b = to ?? own;
      if (to && t >= 1) {
        lands(to);
        return;
      }
      const turn = Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face)),
        rocks = to ? 1 - k : k,
        arch = Math.sin(Math.PI * k) * 0.35;
      way
        .setFromAxisAngle(UP, a.face + turn * k + Math.PI / 2)
        .multiply(tips.setFromAxisAngle(FORE, Math.sin(seconds * 5) * 0.035 * rocks));
      moves.at(
        place.compose(at.set(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k + arch, -(a.y + (b.y - a.y) * k)), way, one),
      );
    },
  };
};
