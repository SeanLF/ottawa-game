import settings from "./hull-slicing.json" with { type: "json" };
import { type Hull, hulling, type Mesh, type Placing } from "./hull-slicing.ts";

type Parts = readonly (readonly [Mesh, Placing])[];
const { slice: SLICE, steps: STEPS } = settings;
export const outliner = (clock = (): number => performance.now()) => {
  const made = new Map<string, readonly Hull[]>(),
    asked = new Map<string, Generator<undefined, readonly Hull[]>>();
  const ahead = (): void => {
    const [[key, work]] = asked,
      now = work.next();
    if (!now.done) return;
    made.set(key, now.value);
    asked.delete(key);
  };
  return {
    hulls: (name: string, tall: number, parts: () => Parts): readonly Hull[] | null => {
      const scale = Math.max(1, Math.round(tall * STEPS)) / STEPS,
        key = `${scale} ${name}`,
        had = made.get(key);
      if (!had && !asked.has(key)) asked.set(key, hulling(parts(), scale));
      return had ?? null;
    },
    step: (): void => {
      for (const until = clock() + SLICE; asked.size && clock() < until; ) ahead();
    },
  };
};
