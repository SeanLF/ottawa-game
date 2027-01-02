import { me, uni } from "../../base/core/runtime-globals.ts";
import type { riders as crowd, Rider } from "./cyclists.ts";
import type { parkedVehicles } from "./parked-vehicles.ts";
import { bikeOf, quiet } from "./passing.ts";
import type { Ground, Parked, Ride } from "./ride.ts";

const LITTER = 60;

interface Needs {
  riders: Awaited<ReturnType<typeof crowd>>;
  world: Ground;
  parked: Parked[];
  park: ReturnType<typeof parkedVehicles>["park"];
  unpark: (one: Parked) => void;
  gone: (k: number) => void;
}

export const driversLeaving = (needs: Needs) => {
  const { riders, world, parked, park, unpark, gone } = needs;
  const litter: { one: Parked; t: number }[] = [];
  const beside2 = (r: Ride, far: number): { x: number; y: number } => {
    const [x, y] = [r.x - r.dy * far, r.y + r.dx * far];
    return world.solid(x, y) ? { x: r.x + r.dy * far, y: r.y - r.dx * far } : { x, y };
  };
  const quits = (r: Ride, k: number): void => {
    const { nerve, model, paint, x, y, z, dx, dy } = r,
      bike = bikeOf(r),
      spot2 = beside2(r, bike ? 0.7 : r.wide / 2 + 0.55),
      id = r.rider
        ? riders.nameOf(r.rider)
        : (world.drives?.(r) ?? riders.nameOf({ who: r.own % riders.grown } as Rider));
    r.left = true;
    r.gates = [];
    if (bike) {
      const at2 = { model, paint: `#${paint.getHexString()}`, x, y, z, face: Math.atan2(dy, dx), lies: true };
      gone(k);
      const one = park(at2);
      if (one) litter.push({ one, t: uni.uT.value });
    }
    world.alight?.(
      id,
      { ...spot2, z, face: Math.atan2(spot2.y - nerve.y, spot2.x - nerve.x) },
      { x: nerve.x, y: nerve.y },
      model,
    );
  };
  const sweepLitter = (now: number): void => {
    for (let k = litter.length - 1; k >= 0; k -= 1) {
      const { one, t } = litter[k],
        far = Math.hypot(one.x - me.x, one.y - me.y);
      if (!parked.includes(one)) litter.splice(k, 1);
      else if (
        now - t > LITTER &&
        quiet() > LITTER &&
        (far > 200 ||
          (far > 60 && me.lift < 20 && (one.x - me.x) * Math.cos(me.look) + (one.y - me.y) * Math.sin(me.look) < 0))
      ) {
        unpark(one);
        litter.splice(k, 1);
      }
    }
  };
  return { beside2, quits, sweepLitter };
};
