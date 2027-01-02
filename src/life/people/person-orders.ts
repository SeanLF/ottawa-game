import { world as town } from "../../base/core/world-settings.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { witness } from "../../place/street/street-life/witness.ts";
import { aftermath } from "./aftermath.ts";
import type { CrowdState } from "./crowd-state.ts";
import { doing, over } from "./habits.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Order, Part, Person, Rush, World } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { backwards } from "./reporter-animations.ts";
import { heeds, isHeld, isLow } from "./unhoused.ts";
import type { walkingAnimations } from "./walking-animations.ts";

const LONG = 0.65;

type Orders = ReturnType<typeof ordersToPeople>;

interface Needs {
  chance: () => number;
  dodge: (x: number, y: number, rush: Rush) => [x: number, y: number] | null;
  orders: Pick<Orders, "child" | "clasps" | "obey" | "scared">;
  parts: WeakMap<Person, Part>;
  pushed: (p: Person) => boolean;
  spared: (p: Person) => boolean;
  stroll: ReturnType<typeof walkingAnimations>["stroll"];
  world: World;
}

export const personOrders = (state: CrowdState, needs: Needs) => {
  const { chance, dodge, orders, parts, pushed, spared, stroll, world } = needs;
  const { child, clasps, obey, scared } = orders;
  const toldTo = (p: Person, part: Part): Order | null =>
    state.rule?.of(p) ??
    (state.rule ? null : aftermath.of(p)) ??
    state.street?.of(p) ??
    runaway.of(p) ??
    witness.of(p, {
      child: child(p),
      spared: spared(p),
      minds: part.kid || part.shown === "pram",
      lead: part.lead && child(p) ? (parts.get(part.lead)?.told ?? null) : null,
    });
  const hearsOrders = (turn: Turn): void => {
    const { p, part } = turn,
      told = part ? toldTo(p, part) : null;
    turn.told = told;
    turn.order = state.lays(
      p,
      part ? heeds(part.shown === "shoulders" ? "shoulders" : part.does.act, part.lead !== undefined, told) : told,
    );
    turn.low = part !== undefined && isLow(part.does.act);
    turn.tied = part !== undefined && (part.does.act === "led" || isHeld(part.does.act));
  };
  const goesHome = ({ p, part, order, rain }: Turn): void => {
    if (
      part &&
      !order &&
      !p.pace &&
      !part.lead &&
      (state.frame + p.own) % 40 === 0 &&
      over(part.habit, town.get().hour)
    ) {
      part.habit = "going home";
      part.mate = undefined;
      stroll(p, rain);
    }
  };
  const followsOrders = (turn: Turn): void => {
    const { p, part, order, rain } = turn;
    if (part && order) obey(p, part, order, rain);
    else if (part?.told) {
      part.told = undefined;
      part.plays = "";
    }
    if (part) clasps(p, part, order);
    turn.lead = part?.lead;
  };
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
  return { hearsOrders, goesHome, followsOrders, getsOutOfTheWay, changesPose, takesStand };
};
