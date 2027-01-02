import type { CrowdState } from "./crowd-state.ts";
import { doing } from "./habits.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Part, Person, Rush, World } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { backwards } from "./reporter-animations.ts";
import { isHeld } from "./unhoused.ts";
import type { walkingAnimations } from "./walking-animations.ts";

const LONG = 0.65;

interface Needs {
  chance: () => number;
  dodge: (x: number, y: number, rush: Rush) => [x: number, y: number] | null;
  pushed: (p: Person) => boolean;
  scared: ReturnType<typeof ordersToPeople>["scared"];
  stroll: ReturnType<typeof walkingAnimations>["stroll"];
  world: World;
}

export const personReactions = (state: CrowdState, needs: Needs) => {
  const { chance, dodge, pushed, scared, stroll, world } = needs;
  const getsOutOfTheWay = (turn: Turn): void => {
    const { p, order, rush, lead, low, rain } = turn,
      flee = !order && rush && !lead && dodge(p.x, p.y, rush);
    turn.flee = flee;
    if (!order && !p.pace && !lead && !low && (flee || p.shy || (!world.track?.(p.x, p.y, 0) && pushed(p))))
      stroll(p, rain);
  };
  const changesPose = ({ part, order, dt, rain }: Turn): void => {
    if (
      part &&
      !order &&
      !part.asks &&
      chance() < dt * LONG &&
      part.shown !== doing(part.does, part.does.carry, rain).act
    ) {
      part.shown = doing(part.does, part.does.carry, rain).act;
      part.plays = "";
    }
  };
  const mayTakeFright = (part: Part, low: boolean): boolean =>
    part.shown !== "shoulders" &&
    !backwards(part.does.act) &&
    !low &&
    !isHeld(part.does.act) &&
    part.does.act !== "helps";
  const holdsStill = ({ p, part, order, low, rush, flee, dt }: Turn): boolean => {
    if (order) return !order.pace;
    return part && mayTakeFright(part, low) ? scared(p, part, rush, !!flee, dt) : false;
  };
  const takesStand = (turn: Turn): void => {
    const { p, part, lead } = turn;
    turn.holds = holdsStill(turn);
    if (part) part.here = state.frame;
    if (lead) {
      p.way = lead.way;
      p.forth = lead.forth;
      p.s = lead.s;
    }
  };
  return { getsOutOfTheWay, changesPose, takesStand };
};
