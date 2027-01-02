import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world as town } from "../../base/core/world-settings.ts";
import type { CrowdState } from "./crowd-state.ts";
import { type Air, dated, doing } from "./habits.ts";
import type { Part, Person } from "./person.ts";
import { timeJump } from "./time-jump.ts";
import type { grades } from "./walkability.ts";
import type { Way } from "./ways.ts";

interface Needs {
  air: () => Air;
  high: ReturnType<typeof grades>;
  parts: WeakMap<Person, Part>;
  people: Person[];
  ways: Way[];
}

export const crowdTimes = (state: CrowdState, needs: Needs) => {
  const { air, high, parts, people, ways } = needs;
  let dream = me.dream,
    era = past();
  const afresh = (): void => {
    state.filled = 0;
    state.since = uni.uT.value;
  };
  const jumped = (): boolean => {
    const { hour, month } = town.get(),
      change = timeJump(state.was, { x: me.x, y: me.y, hour, month });
    state.turned = change.turned;
    state.was = change.now;
    return change.jumped;
  };
  const redresses = (): void => {
    for (let k = people.length - 1; k >= 0; k -= 1) {
      const part = parts.get(people[k]);
      if (part?.does.act === "jog") people.splice(k, 1);
      else if (part) {
        part.does = dated(part.does);
        part.shown = doing(part.does, part.does.carry, air().rain).act;
        part.plays = "";
      }
    }
  };
  const followTimes = (): void => {
    if (dream !== me.dream) {
      dream = me.dream;
      afresh();
      state.looked = [1e9, 1e9];
    }
    if (era !== past()) {
      era = past();
      for (const w of ways) w.open = undefined;
      high.forget();
      afresh();
      if (era) redresses();
    }
    state.turned = false;
    if (jumped()) afresh();
  };
  return { afresh, followTimes };
};
