import table from "./alarm.json" with { type: "json" };

export type Kind = keyof typeof table;
/** Something that frightens the street. `by` says who made it, so that nobody runs from himself. */
export interface Alarm {
  kind: Kind;
  x: number;
  y: number;
  by: "player" | "other";
  t: number;
}
interface Hearer {
  x: number;
  y: number;
  own: number;
}

const KEEPS = 90,
  SOON = 0.2,
  LATE = 1,
  FAINT = 0.75,
  AGAIN: Partial<Record<Kind, number>> = { scream: 1, glass: 1, zombie: 2, weapon: 2, blade: 2 };
/** What has to be seen, for it makes no noise that carries. */
export const SILENT: readonly Kind[] = ["weapon", "blade", "zombie"];
/** Nobody jumps in the same moment as his neighbour: 0.2 to 1 s, always the same for the same person. */
export const delayOf = (own: number): number => SOON + (LATE - SOON) * ((own * 0.6180339887) % 1);
/** One list of what was heard or seen in the last moments. Whoever makes a noise raises it; everybody in the street asks for himself. */
export const alarms = () => {
  const all: Alarm[] = [],
    ears = new Set<(a: Alarm) => void>();
  return {
    raise: (a: Alarm): void => {
      const gap = AGAIN[a.kind];
      if (gap && all.some((o) => o.kind === a.kind && a.t - o.t < gap && Math.hypot(o.x - a.x, o.y - a.y) < 6)) return;
      while (all.length && a.t - all[0].t > KEEPS) all.shift();
      all.push(a);
      for (const ear of ears) ear(a);
    },
    on: (ear: (a: Alarm) => void): (() => void) => {
      ears.add(ear);
      return () => {
        ears.delete(ear);
      };
    },
    /** The newest alarm that reached this one and that is later than `after`. Some hear less well than others. A gun has to be seen: `sees` says whether it is in his view. */
    heard: (
      { x, y, own }: Hearer,
      after: number,
      t: number,
      sees: (a: Alarm) => boolean = () => true,
    ): Alarm | null => {
      for (let k = all.length - 1; k >= 0; k -= 1) {
        const a = all[k];
        if (a.t <= after) return null;
        if (
          t - a.t >= delayOf(own) &&
          Math.hypot(a.x - x, a.y - y) < table[a.kind].reach * (FAINT + (1 - FAINT) * ((own * 0.7548776662) % 1)) &&
          (!SILENT.includes(a.kind) || sees(a))
        )
          return a;
      }
      return null;
    },
    latest: (): Alarm | null => all.at(-1) ?? null,
  };
};
export const alarm = alarms();
