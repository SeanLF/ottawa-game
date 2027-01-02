import type { Person } from "../../../life/people/person.ts";
import { crowdCensus, startTurn, type Turn } from "./crowd-census.ts";
import { crowdChanges, slides } from "./crowd-changes.ts";
import type { Horde } from "./horde-entries.ts";
import type { RoundState } from "./round-state.ts";
import type { Strike } from "./zombie-hits.ts";
import type { Being, Mind } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";
import { zombieSenses } from "./zombie-senses.ts";

interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  keeps: (t: number) => void;
  first: number;
  hit: Strike;
  hunt: (b: Being, m: Mind, prey: Being[], t: number, dt: number) => void;
}

export const crowdFrame = (state: RoundState, needs: Needs) => {
  const counts = crowdCensus(state, needs),
    senses = zombieSenses(state, needs),
    changes = crowdChanges(state, needs),
    turn: Turn = startTurn(),
    { minds, hunt } = needs;
  return (people: Person[], dt: number): void => {
    counts(turn, people, dt);
    const { t, all, prey } = turn;
    for (const [b, m] of all) {
      const { state: was } = m.soul;
      slides(minds, turn, b, m);
      if (was === "zombie") hunt(b, m, prey, t, dt);
      else if ((was === "calm" || was === "flees") && (m.think -= dt) < 0) senses(turn, b, m);
      changes(turn, b, m);
    }
    if (state.over) minds.reunite(people);
  };
};
