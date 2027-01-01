const PHASES = ["air", "move", "world", "people", "draw"] as const;
export type Phase = (typeof PHASES)[number];
export interface Frame {
  readonly dt: number;
  readonly calm: number;
  readonly snow: number;
  readonly snowing: number;
  readonly rain: number;
  readonly open: boolean;
  readonly out: boolean;
}
export interface Step {
  readonly name: string;
  readonly phase: Phase;
  readonly outdoors?: boolean;
  step(frame: Frame): void;
}
export const peopleStep = (name: string, step: Step["step"]): Step => ({ name, phase: "people", step });
export const outdoorStep = (name: string, step: Step["step"]): Step => ({ ...peopleStep(name, step), outdoors: true });
type Safe = <T>(name: string, part: () => T, otherwise: T) => T;
interface Timed {
  sum: number;
  longest: number;
}
export const stepping = (steps: readonly Step[], { safe, now }: { safe: Safe; now: () => number }) => {
  const seen = new Set<string>(),
    taken = new Map<string, Timed>(),
    buckets: { one: Step; timed: Timed }[][] = PHASES.map(() => []);
  for (const one of steps) {
    if (seen.has(one.name)) throw new Error(`two steps named ${one.name}`);
    seen.add(one.name);
    const timed: Timed = { sum: 0, longest: 0 };
    taken.set(one.name, timed);
    buckets[PHASES.indexOf(one.phase)].push({ one, timed });
  }
  return {
    run: (phase: Phase, frame: Frame, lacks?: (name: string) => boolean): void => {
      for (const { one, timed } of buckets[PHASES.indexOf(phase)]) {
        if ((one.outdoors && !frame.out) || lacks?.(one.name)) continue;
        const start = now();
        safe(one.name, () => one.step(frame), undefined);
        const spent = now() - start;
        timed.sum += spent;
        if (spent > timed.longest) timed.longest = spent;
      }
    },
    times: (): Record<string, [sum: number, longest: number]> => {
      const out: Record<string, [number, number]> = {};
      for (const [name, timed] of taken) {
        out[name] = [timed.sum, timed.longest];
        timed.sum = 0;
        timed.longest = 0;
      }
      return out;
    },
  };
};
