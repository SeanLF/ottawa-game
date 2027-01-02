import { me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { ENDS } from "./crowd-limits.ts";
import type { CrowdState } from "./crowd-state.ts";
import { gives, walks as paces, skirts } from "./gait.ts";
import { SLOWED } from "./habits.ts";
import { HEEDS, HIM, type keepingDistance, NOWAY } from "./keeping-distance.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Part, World } from "./person.ts";
import type { personHeading } from "./person-heading.ts";
import type { personMounted } from "./person-mounted.ts";
import type { Turn } from "./person-turn.ts";
import { may } from "./walkability.ts";
import { tarries } from "./walking-together.ts";

const LEADS = 0.6;

type Distance = ReturnType<typeof keepingDistance>;

interface Needs {
  back: ReturnType<typeof ordersToPeople>["back"];
  distance: Pick<Distance, "among" | "leads" | "moves" | "side">;
  heading: ReturnType<typeof personHeading>;
  mounted: ReturnType<typeof personMounted>;
  settle: (p: { x: number; y: number; z: number; face: number }, dt: number) => void;
  world: World;
}

export const personPace = (state: CrowdState, needs: Needs) => {
  const { back, distance, heading, mounted, settle, world } = needs;
  const { among, leads, moves, side } = distance;
  const strides = ({ p, order, flee }: Turn, walks: Part): number => {
    const own = Math.min(
      SLOWED[walks.shown] ?? Infinity,
      order?.pace ?? (p.shy ? Math.max(HEEDS, p.pace) : p.pace * (flee ? 1.7 : 1)),
    );
    return own * (order || p.shy ? 1 : tarries(walks.lag));
  };
  const comesToPlayer = ({ p, order }: Turn): boolean =>
    order?.to !== undefined &&
    (me.x - p.x) * state.gx + (me.y - p.y) * state.gy > 0.7 * Math.hypot(me.x - p.x, me.y - p.y);
  const givesWay = ({ p, order, flee }: Turn, walks: Part, t: number): void => {
    const g = walks.gait;
    if (!order && !flee) {
      if (gives(g, t, p.own, side) === "back") {
        back(p);
        state.headed += Math.PI;
      }
    } else g.round = 0;
  };
  const swings = (order: Turn["order"], walks: Part, pace: number): number =>
    !order && walks.does.act === "lead" ? LEADS : Math.max(order ? 1.5 : 1, pace / 1.5);
  const strolls = (turn: Turn, walks: Part, goal: number): void => {
    const { p, order, dt } = turn,
      g = walks.gait,
      t = uni.uT.value,
      pace = strides(turn, walks),
      toHim = comesToPlayer(turn);
    state.self = p;
    givesWay(turn, walks, t);
    const way = g.round ? skirts(g, state.headed, dt, leads) : goal,
      walls = !order?.into,
      free = pace > ENDS ? among(p, walks, way, pace, me.lift < 3 && !toHim ? HIM : 0, walls) : NOWAY;
    p.face = paces(
      g,
      p.face,
      way,
      pace,
      free.x,
      free.y,
      t,
      dt,
      swings(order, walks, pace),
      order?.to !== undefined || p.shy !== undefined,
    );
    walks.lag = 0;
    moves(p, g, g.v, dt, walls, !order || order.into === true);
  };
  const shufflePace = ({ p, order, flee }: Turn): number =>
    (order?.backs ? -1 : 1) * (order?.pace ?? p.pace * (flee ? 1.7 : 1));
  const walledOff = ({ p, order }: Turn, x: number, y: number): unknown =>
    order && !order.into && world.solid(x, y) && !world.solid(p.x, p.y);
  const shuffles = (turn: Turn, goal: number): void => {
    const { p, order, dt } = turn,
      left = wrap(goal - p.face),
      nimble = (order?.from ? 7 : 2.8) * dt;
    p.face += Math.max(-nimble, Math.min(nimble, left));
    const go = shufflePace(turn) * dt * (Math.abs(left) > 1.2 ? 0.35 : 1);
    const nx = p.x + Math.cos(p.face) * go,
      ny = p.y + Math.sin(p.face) * go;
    if (may(world, nx, ny, p.z, p) && !walledOff(turn, nx, ny)) {
      p.x = nx;
      p.y = ny;
    } else p.side *= 0.5;
    settle(p, dt);
  };
  const goesOwnWay = (turn: Turn): void => {
    const { p, part, order } = turn;
    state.self = p;
    heading.looksAlongWay(turn);
    const walks = part && !order?.mount && !order?.backs && order?.ill === undefined ? part : null;
    heading.steersClear(turn, walks);
    const goal = heading.headsFor(turn);
    if (walks) strolls(turn, walks, goal);
    else if (part && order?.mount) mounted.ridesOn(turn, part);
    else shuffles(turn, goal);
  };
  return { goesOwnWay };
};
