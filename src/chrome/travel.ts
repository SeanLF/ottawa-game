import type { World } from "../chrome";
import type { Spot } from "./places";
import { away, loaded, type Plan } from "./places";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const travel = (world: World) => {
  const { me } = world;
  let goal: Spot = me, waits: Plan | null = null, low = true, face: number | null = null, tilt: number | null = null, wrote = 0;
  const turnTo = (look: number) => { face = look; tilt = null; wrote = me.look; };
  const aim = (plan: Plan) => {
    face = null;
    if (!plan.towards) return;
    const to = plan.towards(goal);
    turnTo(Math.atan2(to.y - goal.y, to.x - goal.x));
    tilt = plan.tilt ?? null;
  };
  const hop = (plan: Plan) => {
    goal = plan.spot();
    if (calm.matches) Object.assign(me, { x: goal.x, y: goal.y, lift: low ? 0 : me.lift, indoors: null });
    else world.go(goal.x, goal.y, low);
    aim(plan);
  };
  const to = (plan: Plan, land = me.lift < 14) => {
    low = land;
    hop(plan);
    waits = [...plan.needs, goal].every((p) => loaded(world, p)) ? null : plan;
    return goal;
  };
  const step = (dt: number) => {
    if (waits && [...waits.needs, goal].every((p) => loaded(world, p))) {
      const plan = waits;
      waits = null;
      if (world.tour() || away(me, goal) < 1) {
        if (away(plan.spot(), goal) > 0.5) hop(plan);
        else if (Math.abs(me.look - wrote) < 1e-4) aim(plan);
      }
    }
    if (face === null) return;
    const left = Math.atan2(Math.sin(face - me.look), Math.cos(face - me.look)), part = calm.matches ? 1 : 1 - Math.exp(-dt * 4);
    if (Math.abs(me.look - wrote) > 1e-4) { face = null; return; }
    me.look += left * part;
    if (tilt !== null) me.tilt += (tilt - me.tilt) * part;
    wrote = me.look;
    if (Math.abs(left) < 0.004 && (tilt === null || Math.abs(tilt - me.tilt) < 0.004)) face = null;
  };
  return { to, step, turnTo };
};
export type Travel = ReturnType<typeof travel>;
