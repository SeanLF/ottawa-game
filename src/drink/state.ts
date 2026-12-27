import { uni } from "../core/core";
import { rows, type Vehicle } from "../player/move.ts";
import { until } from "../taking/custody.ts";
import { filled, type Glass, late, lateBy, passed, SOBER, table } from "./rules.ts";

let now: Glass = SOBER,
  line: Parameters<typeof late>[0] = [],
  barred = -1,
  drove = -Infinity;
/** What he drank, for all who ask: his feet, his hands, the picture and the law. Only src/drink/index.ts gives him another one. */
export const glass = {
  /** During a game nothing of it shows. */ off: false,
  get: (): Glass => (now = passed(now, uni.uT.value)),
  set: (next: Glass): void => {
    now = next;
  },
  /** The drinks that show just now. */
  had: (): number => (glass.off ? 0 : glass.get().had),
  /** Where he steers now: what he wanted a moment ago. */
  steers: (side: number): number => {
    const next = late(line, uni.uT.value, side, lateBy(glass.had()));
    line = next.line;
    return next.side;
  },
  /** Called while he has an engine under him: does he have too much in him for it? */
  drives: (): boolean => {
    const much = glass.had() >= table.drives.from;
    if (much) drove = uni.uT.value;
    return much;
  },
  /** Was he at a wheel with too much in him a moment ago? Nobody says anything nice about that. */
  drove: (): boolean => uni.uT.value - drove < table.drives.quiet,
  bars: (): void => {
    barred = uni.uT.value + table.drives.bars;
  },
  /** What he hears when he wants to start an engine all the same; null when he may. */
  no: (): string | null => {
    const time = until(barred, uni.uT.value);
    return time && filled(table.says.barred, { time });
  },
};
export const engined = (ride: string | null): boolean => {
  const row = ride === null ? undefined : rows[ride as Vehicle];
  return (
    row !== undefined && (row.engine !== undefined || row.motor === true || table.drives.also.includes(ride ?? ""))
  );
};
