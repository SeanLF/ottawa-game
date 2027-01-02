import { me, uni } from "../../base/core/runtime-globals.ts";
import { type Car, dents, wronged } from "../damage/dents-and-panes.ts";
import { jolted } from "../damage/parked-damage.ts";
import type { Person } from "../people/person.ts";
import { tumbling } from "../physics/city-physics-bridge.ts";
import { heft, share } from "../traffic/vehicle-weight.ts";
import { bodyOf, crashing, type Other } from "./car-collisions.ts";
import { bangs } from "./crash-sounds.ts";

type Site = Parameters<typeof crashing>[0];
type At = { x: number; y: number };

interface Rolling {
  readonly now: { slides: Site["slides"]; rides: Iterable<object>; stands: () => Iterable<object> } | null;
}

export const colliding = ({
  wheels,
  buses,
  crowd,
  solid,
  wet,
  driver,
  ride,
  body,
  weight,
}: {
  wheels: Rolling;
  buses: { readonly now: { rides: Iterable<object> } | null };
  crowd: {
    readonly now: {
      people: readonly Person[];
      parts: { get: (person: Person) => { told?: unknown } | undefined };
      alight: (id: string, at: At & { z: number; face: number }) => Person | null;
    } | null;
  };
  solid: (x: number, y: number) => unknown;
  wet: Site["wet"];
  driver: (model: string, own: number) => string;
  ride: () => string | null;
  body: (ride: string) => { steel: boolean; front: number; rear: number; wide: number };
  weight: (ride: string | null) => number;
}) => {
  const heavy = (box: object): number => {
    const { fleet = "cars", model = fleet } = box as { fleet?: string; model?: string };
    return heft({ fleet, model });
  };
  const bang = (all: readonly object[], hit: object, at: At, into: number): void => {
    for (const one of all) if ("model" in one) dents(one as Car, at, into);
    jolted(hit, uni.uT.value);
    bangs(
      { left: Math.sin(Math.atan2(at.y - me.y, at.x - me.x) - me.look), far: Math.hypot(at.x - me.x, at.y - me.y) },
      into,
    );
  };
  const cars = crashing({
    slides: (box) => wheels.now?.slides(box) ?? null,
    heavy,
    speed: (box) => {
      const v = (box as { v?: number }).v ?? 0;
      return { vx: box.dx * v, vy: box.dy * v };
    },
    others: () =>
      [...(wheels.now?.rides ?? []), ...(wheels.now?.stands() ?? []), ...(buses.now?.rides ?? [])] as Other[],
    world: tumbling,
    people: () => (crowd.now?.people ?? []).filter((p) => !crowd.now?.parts.get(p)?.told),
    free: (x, y) => !solid(x, y),
    met: (a, b, at, into) => {
      bang([a, b], b, at, into);
    },
    now: () => uni.uT.value,
    wet,
    leaves: (box, at) => {
      const { model = "", own } = box as { model?: string; own?: number },
        face = Math.atan2(at.y - (box as Other).y, at.x - (box as Other).x),
        p = own === undefined ? null : crowd.now?.alight(driver(model, own), { ...at, face });
      if (p) tumbling.soaks(p);
    },
  });
  const met = (
    box: object,
    him: { vx: number; vy: number; face: number; spin: number },
    at: At,
    n: At,
  ): ReturnType<typeof cars.met> => {
    const riding = ride(),
      shaped = riding ? body(riding) : null,
      mine = weight(riding),
      got = shaped?.steel
        ? cars.met(box as Other, bodyOf({ x: me.x, y: me.y, ...him, ...shaped }, mine, him.spin), at, n)
        : null;
    if (got && share(mine, heavy(box)) === 0) {
      bang([box], box, at, Math.hypot(him.vx, him.vy));
      if ("model" in box) wronged.push({ car: box as Car, by: "crash" });
    }
    return got;
  };
  return { ...cars, met };
};
