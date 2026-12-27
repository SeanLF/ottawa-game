import {
  begins,
  begun,
  type Combo,
  type Doing,
  goes,
  type Now,
  strung,
  type Trick,
  type Turned,
  turned,
  turnsInto,
} from "./rules.ts";

let doing: Doing | null = null,
  flies = 0,
  spent = false,
  combo: Combo | null = null,
  clock = 0;
/** The trick that he is at. The rules are in rules.ts and what there is in tricks.json; whoever moves him steps it and whoever draws him asks it. */
export const tricks = {
  now: (): Turned | null => (doing ? turned(doing) : null),
  row: (): Trick | null => doing?.row ?? null,
  /** He is held where he is until it is over. */
  holds: (): boolean => doing?.row.take !== undefined,
  /** The hop button went down on the ground: true if that begins a trick, and then he does not hop. */
  press: (now: Now): boolean => {
    const row = doing ? null : begins({ ...now, hop: true }, 0);
    if (row?.starts !== "ground") return doing !== null;
    doing = begun(row, now.way);
    return true;
  },
  /** `began` is a trick that has just begun, and `end` how one ended. */
  step: (dt: number, now: Now): { began?: Trick; end?: { row: Trick; t: number; how: "landed" | "missed" } } => {
    clock += dt;
    flies = now.air ? flies + dt : 0;
    if (!now.air) spent = false;
    const other = doing && turnsInto(doing, now, flies),
      row = other ?? (doing || spent ? null : begins(now, flies));
    if (row && (row.starts === "air" || row.holds)) {
      doing = begun(row, now.way);
      spent = row.starts === "air" && row.way !== null;
      return { began: row };
    }
    if (!doing) return {};
    const { doing: next, end } = goes(doing, now, dt),
      was = doing.row;
    if (end && was.way === null) spent = true;
    doing = end || !was.rides.includes(now.ride) ? null : next;
    return end ? { end: { row: was, t: next.t, how: end } } : {};
  },
  /** One more that he landed: what it is worth, with those shortly before it. */
  counts: (row: Trick, much: number): { combo: Combo; pays: number } => {
    const next = strung(combo, row, clock, much);
    ({ combo } = next);
    return next;
  },
  stops: (): void => {
    doing = null;
  },
  misses: (): void => {
    doing = combo = null;
  },
};
