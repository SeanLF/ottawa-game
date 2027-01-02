import { happen } from "../../../base/core/game-events.ts";
import { heard } from "../../../base/core/hearing.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { note } from "../../../base/core/ui-store.ts";
import type { Person } from "../../../life/people/person.ts";
import { warnOf } from "../../../place/street/street-life/danger-state.ts";
import { standsGround } from "../../../place/street/street-life/driver-panic.ts";
import type { Spot } from "..";
import { solemn } from "../protected-places.ts";
import { grenades } from "./grenades.ts";
import type { Horde } from "./horde-entries.ts";
import { carries, type RoundState } from "./round-state.ts";
import { type Being, isDog, type Mind } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const FEW = 3,
  HEARD = 22,
  NEAR = 3,
  CRIES = 9;

export type Pair = readonly [Being, Mind];
export interface Turn {
  t: number;
  dt: number;
  all: Pair[];
  ill: Pair[];
  prey: Being[];
  running: Pair[];
  you: Spot | null;
  undeadNow: Being[];
  stands: boolean;
}
interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  keeps: (t: number) => void;
  first: number;
}

export const startTurn = (): Turn => ({
  t: 0,
  dt: 0,
  all: [],
  ill: [],
  prey: [],
  running: [],
  you: null,
  undeadNow: [],
  stands: false,
});

const gathers = ({ setting: { stage, crowd }, minds }: Needs, turn: Turn, people: Person[], dt: number): void => {
  const t = uni.uT.value,
    all = [...people, ...crowd.dogs()].map((b) => {
      const m = minds.mindOf(b);
      m.safe = minds.safe(b, m.kind);
      return [b, m] as const;
    });
  turn.t = t;
  turn.dt = dt;
  turn.all = all;
  turn.ill = all.filter(([, m]) => m.soul.state === "zombie" && !m.left);
  turn.prey = all.filter(([b]) => minds.hunted(b)).map(([b]) => b);
  turn.running = all.filter(([, m]) => m.soul.state === "flees" && t - m.soul.since > 0.4);
  turn.you = stage.player();
};

const counts = (state: RoundState, { minds, coming }: Needs, turn: Turn): void => {
  const { t, all, ill } = turn,
    present = new Set<Being>(all.map(([b]) => b));
  turn.undeadNow = ill.map(([b]) => b);
  turn.stands = standsGround("officers");
  for (const b of state.previous) if (!present.has(b) && minds.mindOf(b).soul.state === "zombie") coming().back();
  state.previous = new Set(ill.filter(([, m]) => m.sent).map(([b]) => b));
  state.undead = ill.map(([b]) => b);
  if (!state.over) warnOf(state.undead.filter((b) => !solemn(b)));
  state.sick = all.filter(([, m]) => m.soul.state === "bitten" || m.soul.state === "turning").length;
  state.occupied = ill.length + state.sick + all.filter(([, m]) => m.bite).length;
  coming().step(t, turn.you && !state.over ? turn.you : null, state.occupied);
  const nextPlace = coming().goal();
  if (nextPlace && nextPlace !== state.offered) {
    state.supply = state.offered = nextPlace;
    state.stockedAt = t;
  }
};

const nextWave = (state: RoundState, { setting: { waves }, first }: Needs, t: number, wave: number): void => {
  state.wave = wave;
  carries(state, grenades.wave);
  state.last = { ...state.wins };
  Object.assign(state.wins, { downs: 0, heads: 0, saved: 0 });
  if (state.wave === waves.length) {
    state.held = true;
    if (!first) happen("over", "zombies won", Math.floor(t - state.begun));
  }
  note({ symbol: "", says: "Quiet for 20 seconds" });
};

const calls = (state: RoundState, needs: Needs, turn: Turn, you: Spot): void => {
  const {
      setting: { sorts, sounds },
      minds,
      coming,
    } = needs,
    { t, ill } = turn,
    now = coming().state(),
    late = !now?.left && ill.length <= FEW;
  for (const [b, m] of ill) {
    if (late) m.his = true;
    if (coming().lost(b, m.stuck, you)) {
      m.left = true;
      state.previous.delete(b);
      if (m.sent) coming().back();
      continue;
    }
    const { calls: loud, brings = 0 } = sorts[m.sort],
      far = Math.hypot(b.x - you.x, b.y - you.y);
    if (loud && !isDog(b) && t - m.cries > CRIES && far < HEARD && far > NEAR && t - m.hurt > 1) {
      m.cries = t;
      sounds.screech(heard(b, me));
      minds.draws(b.x, b.y, loud, t);
      coming().calls(brings);
    }
  }
};

export const crowdCensus =
  (state: RoundState, needs: Needs) =>
  (turn: Turn, people: Person[], dt: number): void => {
    gathers(needs, turn, people, dt);
    counts(state, needs, turn);
    const { t } = turn,
      now = needs.coming().state();
    if (now && now.wave > state.wave) nextWave(state, needs, t, now.wave);
    if (now?.phase === "comes" && now.sent === 1 && t === now.last) needs.keeps(t);
    if (turn.you && now) calls(state, needs, turn, turn.you);
  };
