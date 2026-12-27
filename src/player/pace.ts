import { rateOf, turns } from "./beat.ts";

const KEEP = 60;
export const pace = (most: () => number | null, kick: number) => {
  const gaps: number[] = [];
  let job: ((now: number) => void) | null = null,
    turn = 0,
    last = 0,
    drawn = -1,
    rest = 0,
    slow = 0,
    quick = 0;
  const run = (now: number): void => {
    if (!job || now <= drawn || now < rest) return;
    /** Slow for half a second after it was quick: the chip has gone down, not the city up. */
    if (kick && drawn > 0) {
      const gap = now - drawn;
      if (gap < 25) {
        quick += 1;
        slow = 0;
      } else if (gap < 200) slow += gap;
      if (quick > 30 && slow > 500) {
        rest = now + kick;
        quick = slow = 0;
      }
    }
    drawn = now;
    job(now);
  };
  const frame = (now: number): void => {
    turn = requestAnimationFrame(frame);
    if (last) {
      gaps.push(now - last);
      if (gaps.length > KEEP) gaps.shift();
    }
    last = now;
    const few = most();
    if (few === null || turns(now, drawn, few)) run(now);
  };
  return {
    start: (each: (now: number) => void): void => {
      job = each;
      turn = requestAnimationFrame(frame);
    },
    stop: (): void => {
      job = null;
      cancelAnimationFrame(turn);
    },
    rate: (): number => most() ?? rateOf(gaps),
    held: (): boolean => most() !== null,
  };
};
