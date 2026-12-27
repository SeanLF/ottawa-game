import raw from "./manners.json" with { type: "json" };

export type Offence = keyof typeof raw.tickets.kinds;
export const { kinds: offences, ...stopping } = raw.tickets;
interface Street {
  lanes: readonly [forth: number, back: number];
  wide: number;
  rank: number;
  bike: number;
}
export interface On {
  street: Street;
  right: number;
  goes: 1 | -1 | 0;
  sign: number | null;
}
const { over, beside } = raw.tickets;
export const against = ({
  street: {
    lanes: [forth, back],
    wide,
    rank,
  },
  right,
  goes,
}: On): boolean => {
  if (!goes || rank < 0) return false;
  const half = ((forth + back) * wide) / 2,
    theirs = goes > 0 ? back : forth,
    side = right * goes;
  return (
    side > -half - beside &&
    side < half + beside &&
    side < theirs * wide - half - (theirs === forth + back ? -2 * half - beside : over)
  );
};
const onTrack = ({ street, right }: On): boolean =>
  street.bike === 2 && Math.abs(right) < (street.wide * Math.max(1, street.lanes[0] + street.lanes[1])) / 2;
export const holding = (all: readonly On[]): On | null => {
  const inside = all.filter(
    ({ street: { lanes, wide, rank }, right }) => rank >= 0 && Math.abs(right) < ((lanes[0] + lanes[1]) * wide) / 2,
  );
  return inside.sort((a, b) => Math.abs(a.right) - Math.abs(b.right))[0] ?? all.find(onTrack) ?? null;
};
export interface Sight {
  on: On | null;
  crossing: boolean;
  slab: boolean;
  speed: number;
  speeds: boolean;
}
export const wrong = ({ on, crossing, slab, speed, speeds }: Sight): Exclude<Offence, "stop"> | null => {
  if (speed < stopping.least) return null;
  if (speeds) return "speed";
  if (crossing) return null;
  if (on && against(on)) return "wrong";
  if (on && onTrack(on)) return "track";
  return !on && slab ? "walk" : null;
};
export interface Rolls {
  near: boolean;
  slowest: number;
}
export const rolled = (was: Rolls, sign: number | null, speed: number): [Rolls, boolean] => {
  if (sign !== null && sign < stopping.sign)
    return [{ near: true, slowest: was.near ? Math.min(was.slowest, speed) : speed }, false];
  return [{ near: false, slowest: Infinity }, was.near && was.slowest > stopping.still];
};
export interface Stop {
  what: Offence;
  since: number;
  stands: number | null;
}
export type Turn = "asked" | "ticket" | "fled" | null;
export const pulled = (
  stop: Stop | null,
  { t, seen, speed }: { t: number; seen: Offence | null; speed: number },
): [Stop | null, Turn] => {
  if (!stop) return seen ? [{ what: seen, since: t, stands: null }, "asked"] : [null, null];
  const stands = speed < stopping.stands ? (stop.stands ?? t) : null;
  if (stands !== null && t - stands > stopping.writes) return [null, "ticket"];
  if (stands === null && t - stop.since > stopping.waits) return [null, "fled"];
  return [{ ...stop, stands }, null];
};
