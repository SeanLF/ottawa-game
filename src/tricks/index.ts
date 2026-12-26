import { begins, begun, type Doing, goes, type Now, type Turned, turned } from "./rules.ts";

let doing: Doing | null = null, flies = 0, spent = false;
/** The trick that he is at. The rules are in rules.ts and what there is in tricks.json; whoever moves him steps it and whoever draws him asks it. */
export const tricks = {
  now: (): Turned | null => (doing ? turned(doing) : null),
  /** He is held where he is until it is over. */
  holds: (): boolean => doing?.row.take !== undefined,
  /** The hop button went down on the ground: true if that begins a trick, and then he does not hop. */
  press: (now: Now): boolean => { const row = doing ? null : begins({ ...now, hop: true }, 0); if (row?.starts !== "ground") return doing !== null; doing = begun(row); return true; },
  step: (dt: number, now: Now): { id: string; end: "landed" | "missed" } | null => {
    flies = now.air ? flies + dt : 0;
    if (!now.air) spent = false;
    if (!doing) {
      const row = spent ? null : begins(now, flies);
      if (row && (row.starts === "air" || row.holds)) { doing = begun(row); spent = row.starts === "air"; }
      return null;
    }
    const { doing: next, end } = goes(doing, now, dt), { id } = doing.row;
    doing = end || !doing.row.rides.includes(now.ride) ? null : next;
    return end && { id, end };
  },
  stops: (): void => { doing = null; },
};
