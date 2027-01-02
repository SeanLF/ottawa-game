import type { RoundState } from "./round-state.ts";

const SAFE = 2.4,
  MENDS = 9;
export const STEP_BACK = 6;

export const heartsOf = (state: RoundState, { hearts }: { hearts: number }): number => hearts + state.extra;

export const takesHeart = (state: RoundState, t: number): void => {
  state.unhurt = t + SAFE;
  state.bitten += 1;
  state.mends = t + MENDS;
};

export const heals = (
  state: RoundState,
  { rules }: { rules: { hearts: number } },
  t: number,
  finish: (t: number) => void,
): void => {
  if (!state.over && state.bitten > 0 && t > state.mends) {
    state.bitten -= 1;
    state.mends = t + MENDS / 2;
  }
  if (!state.over && state.bitten >= heartsOf(state, rules)) finish(t);
};
