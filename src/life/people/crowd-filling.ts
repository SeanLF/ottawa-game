import { me, uni } from "../../base/core/runtime-globals.ts";
import { layers } from "../../base/core/world-settings.ts";
import { quality } from "../../base/quality/settings.ts";
import { REACH } from "./crowd-limits.ts";
import { crowdUsual } from "./crowd-size.ts";
import type { CrowdState } from "./crowd-state.ts";
import type { Air } from "./habits.ts";
import type { peopleArriving } from "./people-arriving.ts";
import type { Part, Person } from "./person.ts";
import { unseen } from "./visibility.ts";
import type { Way } from "./ways.ts";

const FIRST = 8;

type Arriving = ReturnType<typeof peopleArriving>;

interface Needs {
  air: () => Air;
  arrive: Arriving["arrive"];
  outworn: Arriving["outworn"];
  parts: WeakMap<Person, Part>;
  people: Person[];
  wardrobe: Arriving["wardrobe"];
  ways: Way[];
}

export const crowdFilling = (state: CrowdState, needs: Needs) => {
  const { air, arrive, outworn, parts, people, wardrobe, ways } = needs;
  const turnedAway = (p: Person, far: number): boolean =>
    state.turned && !parts.get(p)?.told && !state.rule && (far > 60 || (far > 12 && unseen(p, far, me)));
  const tooFar = (p: Person, far: number): boolean =>
    far > REACH * 1.12 || (far > 115 && state.guests.has(p) && !state.rule);
  const surplus = (p: Person, far: number, want: number, left: number): boolean =>
    left > want * 1.15 && (!want || (far > 45 && unseen(p, far, me)));
  const leaves = (p: Person, far: number, chill: number, want: number, left: number): boolean =>
    !parts.get(p)?.lead &&
    (outworn(p, chill) ||
      turnedAway(p, far) ||
      tooFar(p, far) ||
      surplus(p, far, want, left) ||
      (!me.dream && ways[p.way].kind === 3));
  const departs = (p: Person, chill: number, want: number, left: number): boolean => {
    const far = Math.hypot(p.x - me.x, p.y - me.y),
      told = parts.get(p)?.told;
    if (told?.gone && (told.into || far > 6)) return true;
    if (told?.keep && far < (typeof told.keep === "number" ? told.keep : REACH * 1.12)) return false;
    return leaves(p, far, chill, want, left);
  };
  const clearsAway = (gone: Set<Person>): void => {
    for (let k = people.length - 1; k >= 0; k -= 1) {
      const p = people[k],
        lead = parts.get(p)?.lead;
      if (gone.has(p) || (lead && gone.has(lead))) people.splice(k, 1);
    }
  };
  const sendsHome = (want: number, chill: number): void => {
    let left = people.length;
    const gone = new Set<Person>();
    for (let k = people.length - 1; k >= 0; k -= 1) {
      const p = people[k];
      if (departs(p, chill, want, left)) {
        gone.add(p);
        left -= 1;
      }
    }
    if (gone.size) clearsAway(gone);
  };
  const letsIn = (want: number): void => {
    for (
      let k = 0;
      k < 6 && !state.street?.shut?.() && people.length < (state.learning || state.dressing ? want * 0.6 : want);
      k += 1
    )
      arrive(state.filled < want * 1.5 && (state.rule !== null || uni.uT.value - state.since < FIRST));
    if (state.filled < want * 1.5) state.filled += 6;
  };
  const fillStreets = (): number => {
    const usual = crowdUsual(me.dream, state.share, state.total, quality().people),
      want = me.lift > 90 || !layers().people ? 0 : Math.max(usual, state.rule?.least ?? 0);
    const { rain, chill } = air();
    if (state.dressing && wardrobe.of(chill)) state.dressing = false;
    sendsHome(want, chill);
    letsIn(want);
    return rain;
  };
  return { fillStreets };
};
