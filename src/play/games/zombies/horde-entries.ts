import { uni } from "../../../base/core/runtime-globals.ts";
import type { Person } from "../../../life/people/person.ts";
import { kit } from "../../shops/owned-items.ts";
import { horde } from "./horde.ts";
import { long } from "./infection-state.ts";
import { heartsOf } from "./player-hearts.ts";
import type { RoundState } from "./round-state.ts";
import { roll } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import { address, quietly, type Setting } from "./zombie-row.ts";

const SURE = 1.1,
  SETS_OUT = 10;

interface Needs {
  setting: Setting;
  minds: Minds;
  first: number;
}

const entering = (state: RoundState, { setting: { rules, sorts }, minds }: Needs) => {
  const begins = (t: number): void => {
    state.begun = t;
    const one = kit.meal();
    if (one) {
      state.extra = one.gives.hearts ?? 0;
      Object.assign(state.found, { t, says: `${one.says}: you have ${heartsOf(state, rules)} hearts now.` });
    }
  };
  return (p: Person, sort: string): void => {
    const m = minds.mindOf(p),
      t = uni.uT.value,
      first = state.begun < 0;
    state.occupied += 1;
    state.previous.add(p);
    m.soul = { state: "zombie", since: t - long("rise"), until: Infinity };
    Object.assign(m, {
      sort,
      walk: first ? "shuffles" : minds.walk(sort, Math.random()),
      his: true,
      sent: true,
      pace: first ? sorts[sort].pace * SURE : minds.pace(p, m.kind, sort),
      heading: p.face,
      hits: 0,
      quick: first ? t + SETS_OUT : -9,
    });
    p.size = sorts[sort].size * (0.96 + 0.08 * roll(p, 0.377));
    if (state.begun < 0) begins(t);
  };
};

export const hordeEntries = (state: RoundState, needs: Needs) => {
  const {
    setting: { stage, crowd, rules, waves },
    minds,
    first,
  } = needs;
  return horde({
    stage,
    crowd,
    rules,
    waves,
    first,
    quiet: quietly && address.get("zombieWave") === "quiet",
    well: () => crowd.people.filter((p) => minds.isWell(p) && minds.hunted(p) && !crowd.child(p)),
    enters: entering(state, needs),
  });
};
export type Horde = ReturnType<typeof hordeEntries>;
