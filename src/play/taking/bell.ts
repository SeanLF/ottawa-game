import { sounds } from "../../base/sound/sounds.ts";

const BEEPS = 3,
  ROUND = 4,
  LASTS = 0.45,
  LOUD = 0.13,
  HIGH = 760;
export const STOPS = 20;
export const beeps = (was: number, now: number): boolean => {
  for (let k = Math.max(0, Math.ceil(was)); k <= now; k += 1)
    if (k < STOPS && k % ROUND < BEEPS && k > was) return true;
  return false;
};
export const bell = () => {
  const { play, tone } = sounds();
  let since: number | null = null,
    last = -1;
  return {
    rings: (t: number): void => {
      if (since === null || t - since > STOPS) {
        since = t;
        last = -1;
      }
    },
    step: (t: number, inside: boolean): void => {
      if (since === null) return;
      if (!inside || t - since > STOPS) {
        since = null;
        return;
      }
      if (beeps(last, t - since))
        play((c) => {
          tone(c, LOUD, LASTS, HIGH, HIGH, "sine");
          tone(c, LOUD / 3, LASTS, HIGH * 2, HIGH * 2, "sine");
        });
      last = t - since;
    },
    on: (): boolean => since !== null,
  };
};
