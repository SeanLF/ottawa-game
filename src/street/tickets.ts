import raw from "./manners.json" with { type: "json" };

/** What a patrol car stops him for. The rest of the street only honks. */
export type Offence = keyof typeof raw.tickets.kinds;
export const { kinds: offences, ...stopping } = raw.tickets;
interface Street {
  lanes: readonly [forth: number, back: number];
  wide: number;
  rank: number /** 2: a track for bicycles. */;
  bike: number;
}
/** Where he is on a street: metres to the right of its middle, and which way he goes along it: 1, -1, or 0 across. */
export interface On {
  street: Street;
  right: number;
  goes: 1 | -1 | 0 /** Metres to a stop sign that is meant for him, null without one. */;
  sign: number | null;
}
const { over, beside } = raw.tickets;
/** Whether he is on the wrong side of the middle line, or against a one-way street. */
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
/** The street that holds him: a track for bicycles only where no lane for cars is under him. */
export const holding = (all: readonly On[]): On | null => {
  const inside = all.filter(
    ({ street: { lanes, wide, rank }, right }) => rank >= 0 && Math.abs(right) < ((lanes[0] + lanes[1]) * wide) / 2,
  );
  return inside.sort((a, b) => Math.abs(a.right) - Math.abs(b.right))[0] ?? all.find(onTrack) ?? null;
};
export interface Sight {
  on: On | null /** In a junction every lane crosses every other. */;
  crossing: boolean /** What is under him is for people on foot. */;
  slab: boolean;
  speed: number;
  speeds: boolean;
}
/** What he does wrong at this moment, without a look at who sees it. A stop sign is judged by `rolled`. */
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
/** Follows him to a stop sign: true once, when he is past it and has not been nearly still before it. */
export const rolled = (was: Rolls, sign: number | null, speed: number): [Rolls, boolean] => {
  if (sign !== null && sign < stopping.sign)
    return [{ near: true, slowest: was.near ? Math.min(was.slowest, speed) : speed }, false];
  return [{ near: false, slowest: Infinity }, was.near && was.slowest > stopping.still];
};
export interface Stop {
  what: Offence;
  since: number /** Since when he stands. */;
  stands: number | null;
}
export type Turn = "asked" | "ticket" | "fled" | null;
/** The patrol car behind him wants him at the side of the road: he stops and pays, or he drives on and that is worse. */
export const pulled = (
  stop: Stop | null,
  { t, seen, speed }: { t: number /** What an officer has just seen him do. */; seen: Offence | null; speed: number },
): [Stop | null, Turn] => {
  if (!stop) return seen ? [{ what: seen, since: t, stands: null }, "asked"] : [null, null];
  const stands = speed < stopping.stands ? (stop.stands ?? t) : null;
  if (stands !== null && t - stands > stopping.writes) return [null, "ticket"];
  if (stands === null && t - stop.since > stopping.waits) return [null, "fled"];
  return [{ ...stop, stands }, null];
};
