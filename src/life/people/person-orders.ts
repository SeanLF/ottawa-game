import { world as town } from "../../base/core/world-settings.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { witness } from "../../place/street/street-life/witness.ts";
import { aftermath } from "./aftermath.ts";
import type { CrowdState } from "./crowd-state.ts";
import { over } from "./habits.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Order, Part, Person } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { heeds, isHeld, isLow } from "./unhoused.ts";
import type { walkingAnimations } from "./walking-animations.ts";

type Orders = ReturnType<typeof ordersToPeople>;

interface Needs {
  orders: Pick<Orders, "child" | "clasps" | "obey">;
  parts: WeakMap<Person, Part>;
  spared: (p: Person) => boolean;
  stroll: ReturnType<typeof walkingAnimations>["stroll"];
}

export const personOrders = (state: CrowdState, needs: Needs) => {
  const { orders, parts, spared, stroll } = needs;
  const { child, clasps, obey } = orders;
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
  return { hearsOrders, goesHome, followsOrders };
};
