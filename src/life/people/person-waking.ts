import { me } from "../../base/core/runtime-globals.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { witness } from "../../place/street/street-life/witness.ts";
import type { carriedGoodsAndDogs } from "./carried-goods-and-dogs.ts";
import type { CrowdState } from "./crowd-state.ts";
import { doing } from "./habits.ts";
import type { Company } from "./instanced-people.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Part, Person } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { waiters } from "./queue-waiters.ts";
import { backwards } from "./reporter-animations.ts";
import { isHeld } from "./unhoused.ts";
import { thinks } from "./update-throttle.ts";

const FADES = 4;

type Goods = ReturnType<typeof carriedGoodsAndDogs>;
type Orders = ReturnType<typeof ordersToPeople>;

interface Needs {
  carry: Goods["carry"];
  child: Orders["child"];
  draw: Company;
  hangs: Goods["hangs"];
  leavesQueue: Orders["leavesQueue"];
  parts: WeakMap<Person, Part>;
  perches: Goods["perches"];
  spared: (p: Person) => boolean;
}

export const personWaking = (state: CrowdState, needs: Needs) => {
  const { carry, child, draw, hangs, leavesQueue, parts, perches, spared } = needs;
  const isCalled = (p: Person): unknown =>
    state.rule?.of(p) ??
    state.street?.of(p) ??
    runaway.of(p) ??
    witness.of(p, { child: child(p), spared: spared(p), minds: false, lead: null });
  const wakes = (turn: Turn): void => {
    const { p, whole } = turn;
    p.drawn = undefined;
    if ((p.act[7] ?? 0) > 0) p.act[7] = Math.max(0, p.act[7] - whole * FADES);
    if (p.shy && (p.shy.left -= whole) < 0) p.shy = undefined;
    turn.wasX = p.x;
    turn.wasY = p.y;
    turn.part = parts.get(p) ?? (waiters.has(p) && isCalled(p) ? leavesQueue(p) : undefined);
  };
  const isBusy = (part: Part): boolean =>
    part.told !== undefined || part.asks !== undefined || part.does.act === "high" || part.dog !== undefined;
  const dozes = (turn: Turn): boolean => {
    const { p, part, whole } = turn;
    if (
      !part ||
      state.rule ||
      thinks(Math.hypot(p.x - me.x, p.y - me.y), state.frame, (part.lead ?? p).own, isBusy(part))
    )
      return false;
    part.owes = (part.owes ?? 0) + whole;
    carry(p, part);
    p.drawn = draw.put(
      p.kind,
      p.x,
      p.y,
      p.z,
      p.face,
      p.size,
      p.act,
      p.own,
      part.look,
      undefined,
      part.does.as === "old",
    );
    if (part.does.pack) hangs(p, 0, p.face);
    return true;
  };
  const catchesUp = (turn: Turn): void => {
    const { part, whole } = turn;
    turn.dt = whole + (part?.owes ?? 0);
    if (part) part.owes = 0;
  };
  const ridesShoulders = (turn: Turn): boolean => {
    const { p, part, dt } = turn;
    if (part?.does.act !== "high") return false;
    if (part.lead) {
      perches(p, part, part.lead, dt);
      return true;
    }
    part.does = { ...part.does, act: "led" };
    part.shown = "led";
    part.plays = "";
    return false;
  };
  const dropsCompanyPose = ({ part, rain }: Turn): void => {
    if (part && !part.lead && (backwards(part.does.act) || isHeld(part.does.act))) {
      part.does = { ...part.does, act: "walk" };
      part.asks = undefined;
      part.shown = doing(part.does, part.does.carry, rain).act;
      if (!part.told) part.plays = "";
    }
  };
  return { wakes, dozes, catchesUp, ridesShoulders, dropsCompanyPose };
};
