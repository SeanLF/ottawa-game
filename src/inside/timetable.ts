export interface Leaves {
  time: string;
  to: string;
  by: string;
}
const hourOf = (time: string): number => {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
};
/** What leaves next after an hour of the day, the earliest first; after the last one of today come those of the morning. */
export const nextOf = <R extends Leaves>(rows: readonly R[], hour: number, many: number): R[] =>
  rows
    .map((r) => ({ r, wait: (((hourOf(r.time) - hour) % 24) + 24) % 24 }))
    .sort((a, b) => a.wait - b.wait)
    .slice(0, many)
    .map(({ r }) => r);
