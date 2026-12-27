/** What the page leaves out for a moment, to learn on this very device what it costs. "all" leaves out nothing. */
export const STEPS = ["all", "half", "flat", "shade", "crowd", "wheels", "life", "city", "paint", "tiny"] as const;
export type Step = (typeof STEPS)[number];
const WAITS = 25,
  LASTS = 2.2,
  SETTLES = 0.6,
  ROUNDS = 2,
  /** Milliseconds for a frame. */ SLOW = 50;
export interface Told {
  step: Step;
  ms: number;
}
/** Which step it is, so many seconds after the page has opened. Null before the first and after the last. */
export const stepAt = (since: number): { step: Step; counts: boolean } | null => {
  const t = since - WAITS,
    k = Math.floor(t / LASTS);
  return t < 0 || k >= STEPS.length * ROUNDS
    ? null
    : { step: STEPS[k % STEPS.length], counts: t - k * LASTS > SETTLES };
};
/** The middle and the slowest frame of each step, in milliseconds. */
export const sums = (all: readonly Told[]): Record<string, [mid: number, most: number]> =>
  Object.fromEntries(
    STEPS.flatMap((step) => {
      const ms = all
        .filter((one) => one.step === step)
        .map((one) => one.ms)
        .sort((a, b) => a - b);
      return ms.length ? [[step, [Math.round(ms[Math.floor(ms.length / 2)]), Math.round(ms[ms.length - 1])]]] : [];
    }),
  );
/** `asked`: `?probe` in the address. A tablet that is slow by itself (`minds`) does it unasked, once. Then the report says what each part costs there. */
export const probing = ({ asked, minds }: { asked: boolean; minds: boolean }) => {
  const all: Told[] = [],
    before: number[] = [];
  let opened = -1,
    now: Step | null = null,
    done = !asked && !minds,
    wished: Step | null = null;
  return {
    step: (t: number, raw: number, open: boolean): void => {
      if (done || !open) return;
      if (opened < 0) opened = t;
      const was = now,
        at = stepAt(t - opened);
      if (!at && was === null) {
        if (t - opened > WAITS / 2) before.push(raw);
        return;
      }
      if (was === null && !asked && before.reduce((sum, ms) => sum + ms, 0) / before.length < SLOW) {
        done = true;
        return;
      }
      now = at?.step ?? null;
      if (at?.counts && was === now) all.push({ step: at.step, ms: raw });
      done = now === null;
    },
    lacks: (step: Step): boolean => now === step || wished === step,
    /** From outside, by tools/phone.py: leaves this out until it asks for something else. */
    wish: (step: string): void => {
      wished = STEPS.find((one) => one === step) ?? null;
    },
    /** Once, when it is through. */
    told: (): Record<string, [number, number]> | undefined => (done && all.length ? sums(all.splice(0)) : undefined),
  };
};
