import type { World } from "../page/chrome";
import { away, type Room } from "./beside.ts";
import { type Stand, together } from "../inside/rooms.ts";
import type { Plan, Spot } from "./places";

const PATIENCE = 6,
  AGAIN = 0.5,
  FRONT = 6,
  WALK = 30,
  NEAR = 20,
  calm = matchMedia("(prefers-reduced-motion: reduce)");
export const travel = (world: World) => {
  const { me } = world;
  let goal: Spot = me,
    waits: Plan | null = null,
    low = true,
    leg: { room: Room; left: number; next: number; gone: boolean } | null = null,
    face: number | null = null,
    tilt: number | null = null,
    wrote = 0;
  /** Whether he is in the shopping centre: from another house he goes out to the street first. */
  const inMall = (): boolean => me.indoors !== null && world.house()?.plan === world.mall()?.plan;
  const turnTo = (look: number) => {
    face = look;
    tilt = null;
    wrote = me.look;
  };
  const aim = (plan: Plan) => {
    face = null;
    if (!plan.towards) return;
    const to = plan.towards(goal);
    turnTo(Math.atan2(to.y - goal.y, to.x - goal.x));
    tilt = plan.tilt ?? null;
  };
  const hop = (plan: Plan) => {
    goal = plan.spot();
    const to = plan.towards?.(goal);
    world.go(goal.x, goal.y, low, to ? { face: Math.atan2(to.y - goal.y, to.x - goal.x), tilt: plan.tilt } : {});
    if (world.tour()?.rush) face = null;
    else aim(plan);
  };
  const known = (plan: Plan) =>
    [...plan.needs, goal].every((p) => world.there(p.x, p.y)) && (!plan.inside || !!world.mall());
  const near = (plan: Plan) => away(me, goal) < (plan.inside ? NEAR : 1);
  const doorTo = ({ x, y }: Room) => {
    const mall = world.mall(),
      lane = mall?.nearest(x, y);
    if (!mall || !lane) return null;
    const [u, v] = mall.outside(lane, FRONT),
      [ox, oy] = lane.door.out;
    return { x: u, y: v, face: Math.atan2(-oy, -ox) };
  };
  const approach = (room: Room) => {
    const door = doorTo(room);
    if (door && !inMall() && (me.indoors !== null || away(me, door) > WALK))
      world.go(door.x, door.y, true, { face: door.face });
    else if (inMall() || world.mall()?.ready() || (leg && leg.left < 0)) world.enter(room.x, room.y, room.level);
  };
  const into = (room: Room) => {
    face = waits = null;
    goal = room;
    leg = !inMall() ? { room, left: PATIENCE, next: AGAIN, gone: false } : null;
    approach(room);
    return goal;
  };
  /** Into a hall. On the floors that he can walk to he goes there himself, to any other room he is brought. */
  const stands = (to: Stand) => {
    face = waits = leg = null;
    goal = to;
    if (world.house()?.plan.name !== to.house || !together(to.house, me.indoors, to.level)) {
      world.arrive(to);
      return goal;
    }
    world.enter(to.x, to.y, to.level);
    if (to.look !== null) turnTo(to.look);
    return goal;
  };
  const to = (plan: Plan, land = me.lift < 14) => {
    if (plan.stand) return stands(plan.stand);
    const room = plan.room?.();
    if (room) return into(room);
    leg = null;
    low = land;
    hop(plan);
    waits = known(plan) ? null : plan;
    return goal;
  };
  const walkOn = (dt: number) => {
    if (!leg) return;
    const { room } = leg,
      trip = world.tour(),
      door = doorTo(room),
      astray = (p: Spot) => !!door && away(p, door) > WALK && away(p, room) > WALK;
    if (trip) {
      leg.gone = true;
      if (astray(trip)) leg = null;
      return;
    }
    if (me.indoors === null && leg.gone && astray(me)) {
      leg = null;
      return;
    }
    if (inMall()) {
      leg = null;
      world.enter(room.x, room.y, room.level);
    } else if (world.speed() > 0.5 || (leg.left -= dt) < -PATIENCE) leg = null;
    else if ((leg.next -= dt) < 0) {
      leg.next = AGAIN;
      approach(room);
    }
  };
  const step = (dt: number) => {
    walkOn(dt);
    if (waits && known(waits)) {
      const plan = waits,
        room = plan.room?.();
      waits = null;
      if (world.tour() || near(plan)) {
        if (room) into(room);
        else if (world.tour()?.rush || away(plan.spot(), goal) > 0.5) {
          hop(plan);
          if (!known(plan)) waits = plan;
        } else if (Math.abs(me.look - wrote) < 1e-4) aim(plan);
      }
    }
    if (face === null) return;
    const left = Math.atan2(Math.sin(face - me.look), Math.cos(face - me.look)),
      part = calm.matches ? 1 : 1 - Math.exp(-dt * 4);
    if (Math.abs(me.look - wrote) > 1e-4) {
      face = null;
      return;
    }
    me.look += left * part;
    if (tilt !== null) me.tilt += (tilt - me.tilt) * part;
    wrote = me.look;
    if (Math.abs(left) < 0.004 && (tilt === null || Math.abs(tilt - me.tilt) < 0.004)) face = null;
  };
  return { to, step, turnTo };
};
export type Travel = ReturnType<typeof travel>;
