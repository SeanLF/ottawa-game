import { uni } from "../../base/core/runtime-globals.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { until } from "../police/jail-timer.ts";
import { filled, type Glass, late, lateBy, passed, SOBER, table } from "./rules.ts";

let now: Glass = SOBER,
  line: Parameters<typeof late>[0] = [],
  barred = -1,
  drove = -Infinity;
export const glass = {
  off: false,
  get: (): Glass => (now = passed(now, uni.uT.value)),
  set: (next: Glass): void => {
    now = next;
  },
  had: (): number => (glass.off ? 0 : glass.get().had),
  steers: (side: number): number => {
    const next = late(line, uni.uT.value, side, lateBy(glass.had()));
    line = next.line;
    return next.side;
  },
  drives: (): boolean => {
    const much = glass.had() >= table.drives.from;
    if (much) drove = uni.uT.value;
    return much;
  },
  drove: (): boolean => uni.uT.value - drove < table.drives.quiet,
  bars: (): void => {
    barred = uni.uT.value + table.drives.bars;
  },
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
