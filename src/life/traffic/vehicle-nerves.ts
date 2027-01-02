import { me, uni } from "../../base/core/runtime-globals.ts";
import {
  type Can,
  next as feels,
  type Fleet as Scared,
  drives as shaken,
} from "../../place/street/street-life/driver-panic.ts";
import type { horns } from "../../place/street/street-life/horns.ts";
import { queued as behind, frets } from "../../place/street/street-life/temper.ts";
import { alarm } from "./alarm.ts";
import type { riders as crowd, Rider } from "./cyclists.ts";
import type { parkedVehicles } from "./parked-vehicles.ts";
import { bikeOf, type passing, quiet } from "./passing.ts";
import type { Ground, Parked, Ride, Turning } from "./ride.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

const LITTER = 60;

type Riders = Awaited<ReturnType<typeof crowd>>;

interface Needs {
  riders: Riders;
  world: Ground;
  parked: Parked[];
  park: ReturnType<typeof parkedVehicles>["park"];
  unpark: (one: Parked) => void;
  noise: ReturnType<typeof horns>;
  planUTurn: ReturnType<typeof passing>["planUTurn"];
  views: ReturnType<typeof passing>["views"];
  gone: (k: number) => void;
}

const scaredAs = ({ ride, bike }: Turn): Scared | null =>
  bike ? "bikes" : ride.fleet === "cars" || ride.fleet === "carts" ? ride.fleet : null;

export const vehicleNerves = (needs: Needs) => {
  const { riders, world, parked, park, unpark, noise, planUTurn, views, gone } = needs;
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
  const decides = (turn: Turn, fleet: Scared, { dt, now }: Moment): Turning | null => {
    const { ride: r, bike, team } = turn;
    const was = r.nerve.does,
      plan: { now: Turning | null } = { now: null },
      can = (): Can => {
        plan.now = planUTurn(r);
        const amid = !bike && r.gates.some((g) => g.held);
        return {
          turns: plan.now !== null,
          leaves: !amid && (bike ? !!r.rider && !r.rider.child : r.model !== "schoolbus" && !team),
          stands: !amid,
        };
      };
    const done =
      was === "leaves"
        ? r.v < 0.3 && now - r.nerve.since > (bike ? 0.35 : 0.9) && (bike || r.open >= 1)
        : was === "turns" && r.turn === null;
    r.nerve = feels(r.nerve, fleet, {
      t: now,
      dt,
      own: r.own,
      news: alarm.heard(r, r.nerve.heard, now, (a) => views(r, a)),
      x: r.x,
      y: r.y,
      dx: r.dx,
      dy: r.dy,
      v: r.v,
      can,
      done,
      escape: r.escape,
    });
    return plan.now;
  };
  const changes = (turn: Turn, plan: Turning | null, { now, demand }: Moment): boolean => {
    const { ride: r, k, bike, team, far } = turn,
      { does } = r.nerve,
      luck = (r.own * 0.381966) % 1;
    if (does === "turns") {
      r.turn = plan;
      r.over = 0;
    }
    if (does === "starts" && far < 90 && !team) {
      if (r.v > 2) noise.brakes(r, bike);
      if (!bike && luck < 0.3) noise.horn(r, now, luck, true);
    }
    if (does === "left") {
      quits(r, k);
      if (bike) {
        demand.have.bikes -= 1;
        return true;
      }
    }
    return false;
  };
  const honks = (turn: Turn, { dt, now, impatientHorns }: Moment): void => {
    const { ride: r, bike, team, far } = turn,
      { does } = r.nerve,
      luck = (r.own * 0.381966) % 1;
    if (
      !bike &&
      !team &&
      !r.left &&
      r.wait > 1.2 &&
      far < 110 &&
      now - r.rang > 3 + luck * 5 &&
      r.by &&
      quiet() < 45 &&
      impatientHorns &&
      noise.horn(r, now, luck, luck > 0.5)
    )
      r.rang = now;
    if (does === "leaves" && !bike && r.v < 0.05) r.open = Math.min(1, r.open + dt * 3);
  };
  const reactsAndQuits = (turn: Turn, moment: Moment): boolean => {
    const { ride: r } = turn,
      fleet = scaredAs(turn);
    if (!(fleet && !r.call && !r.free && (moment.awake || r.escape || r.nerve.does !== "rides"))) return false;
    const was = r.nerve.does,
      plan = decides(turn, fleet, moment);
    if (r.nerve.does !== was && changes(turn, plan, moment)) return true;
    honks(turn, moment);
    return false;
  };
  const queuesImpatiently = (turn: Turn, { now, impatientHorns, hisServes }: Moment): number => {
    const { ride: r, bike, team, far } = turn,
      place3 = !bike && !team && !r.left && !r.turn && !r.free && r.wait > 1 && far < 110 ? behind(r) : 0;
    if (!place3 || hisServes) return 0;
    const does = frets(r.wait, now - r.rang, r.own, place3 > 1);
    if (does === "flash") {
      r.rang = now;
      r.blinks = now;
    } else if (impatientHorns && does && noise.horn(r, now, (r.own * 0.381966) % 1, does === "long")) {
      r.rang = now;
      if (place3 === 1) r.blinks = now;
    }
    return 1;
  };
  const takesNerve = (turn: Turn): void => {
    const { ride: r } = turn,
      fleet = scaredAs(turn);
    turn.nerve = fleet && r.nerve.does !== "rides" ? r.nerve : null;
    turn.wild = turn.nerve && fleet ? shaken(turn.nerve, fleet) : null;
  };
  return { beside2, sweepLitter, reactsAndQuits, queuesImpatiently, takesNerve };
};
