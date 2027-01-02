import {
  type Can,
  next as feels,
  type Fleet as Scared,
  drives as shaken,
} from "../../place/street/street-life/driver-panic.ts";
import type { horns } from "../../place/street/street-life/horns.ts";
import { queued as behind, frets } from "../../place/street/street-life/temper.ts";
import { alarm } from "./alarm.ts";
import type { driversLeaving } from "./drivers-leaving.ts";
import { type passing, quiet } from "./passing.ts";
import type { Turning } from "./ride.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

interface Needs {
  noise: ReturnType<typeof horns>;
  planUTurn: ReturnType<typeof passing>["planUTurn"];
  views: ReturnType<typeof passing>["views"];
  quits: ReturnType<typeof driversLeaving>["quits"];
}

const scaredAs = ({ ride, bike }: Turn): Scared | null =>
  bike ? "bikes" : ride.fleet === "cars" || ride.fleet === "carts" ? ride.fleet : null;

const honks = (turn: Turn, { dt, now, impatientHorns }: Moment, noise: ReturnType<typeof horns>): void => {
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
const queues = (turn: Turn, { now, impatientHorns, hisServes }: Moment, noise: ReturnType<typeof horns>): number => {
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
export const vehicleNerves = (needs: Needs) => {
  const { noise, planUTurn, views, quits } = needs;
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
  const reactsAndQuits = (turn: Turn, moment: Moment): boolean => {
    const { ride: r } = turn,
      fleet = scaredAs(turn);
    if (!(fleet && !r.call && !r.free && (moment.awake || r.escape || r.nerve.does !== "rides"))) return false;
    const was = r.nerve.does,
      plan = decides(turn, fleet, moment);
    if (r.nerve.does !== was && changes(turn, plan, moment)) return true;
    honks(turn, moment, noise);
    return false;
  };
  const takesNerve = (turn: Turn): void => {
    const { ride: r } = turn,
      fleet = scaredAs(turn);
    turn.nerve = fleet && r.nerve.does !== "rides" ? r.nerve : null;
    turn.wild = turn.nerve && fleet ? shaken(turn.nerve, fleet) : null;
  };
  const queuesImpatiently = (turn: Turn, moment: Moment): number => queues(turn, moment, noise);
  return { reactsAndQuits, queuesImpatiently, takesNerve };
};
