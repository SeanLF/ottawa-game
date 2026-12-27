/** One part of the city that throws must not stop the picture: it rests, longer each time, and tries again. */
export const FIRST = 500,
  LONGEST = 30_000;
interface Blown {
  until: number;
  rests: number;
}
export const fuses = (tell: (e: unknown) => void, clock: () => number = () => performance.now()) => {
  const blown = new Map<string, Blown>();
  /** Runs the part, or gives `otherwise` while it rests. */
  return <T>(name: string, part: () => T, otherwise: T): T => {
    const had = blown.get(name);
    if (had && clock() < had.until) return otherwise;
    try {
      const made = part();
      if (had) blown.delete(name);
      return made;
    } catch (e) {
      const rests = Math.min(LONGEST, had ? had.rests * 2 : FIRST);
      blown.set(name, { until: clock() + rests, rests });
      tell(e);
      return otherwise;
    }
  };
};
