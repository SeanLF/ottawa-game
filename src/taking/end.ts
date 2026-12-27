import { cityOf } from "../cities/city.ts";
import { type Ending, table, type Term } from "../life/rules.ts";
import type { State } from "../core/world.ts";

/** What he says to it: sorry, not sorry, or, when he was shot, that he gets up. */
export type Answer = "sorry" | "jail" | "up";
export type End =
  | {
      kind: "caught";
      since: number;
      ride: string /** Not by a hand but by a shot. */;
      hurt?: boolean;
      chose?: Answer;
      at?: number /** He is on his way to a judge, or stands before one. */;
      court?: "comes" | "hears" /** What he did costs years: so many when he is sorry, and so many when he is not. */;
      terms?: { sorry: Term; jail: Term } | null;
    }
  | { kind: "free"; since: number; chose: Answer /** So many years have passed. */; years?: number }
  | { kind: "lost"; since: number }
  | null;
/** Seconds: before the first answer counts, before the next press goes on, how long the words after it stay, and when it is answered for him. */
const LEAST = 1.2,
  NEXT = 0.8,
  READS = 8,
  WAITS = 60,
  FALLS = 0.4,
  TELLS = 3.5,
  /** The years that passed are large on the screen for so long. */ LATER = 5,
  BLINK = 0.35,
  /** Before he can choose what comes after his death. */ READY = 1.5,
  /** How long he lies there before it gets dark, and how long a court may take to open. */ SHOWN = 2.4,
  PATIENCE = 9;
/** The years he has chosen, once he has answered. */
export const termOf = (end: End): Term | null =>
  end?.kind === "caught" && end.chose && end.chose !== "up" ? (end.terms?.[end.chose] ?? null) : null;
/** How a chase ends. Caught: he lies there until he has answered, reads what comes of it, and then stands free. Lost: the last leaf fell. */
export const ended = (
  was: End,
  {
    t,
    held,
    grips,
    fell,
    answer = null,
    court = "none",
  }: {
    t: number;
    held: number | null;
    grips: number;
    fell: boolean;
    answer?: Answer | null /** Whether he is before the judge, or no court hears him. */;
    court?: "due" | "there" | "none";
  },
): End => {
  if (was?.kind === "caught") {
    if (was.court === "comes")
      return court === "there"
        ? { ...was, court: "hears", since: t }
        : court === "none" || t - was.since > PATIENCE
          ? { ...was, court: undefined }
          : was;
    if (termOf(was)?.dies) return was;
    if (was.chose) {
      const read = t - (was.at ?? t);
      return read > READS || (answer && read > NEXT)
        ? { kind: "free", since: t, chose: was.chose, ...(termOf(was) && { years: termOf(was)?.years }) }
        : was;
    }
    const said = t - was.since > WAITS ? "jail" : t - was.since > LEAST ? answer : null;
    return said ? { ...was, chose: was.hurt ? "up" : said, at: t } : was;
  }
  if (held !== null && t - held >= grips) return { kind: "caught", since: t, ride: "" };
  if (fell) return { kind: "lost", since: t };
  return was && t - was.since > (was.kind === "free" && was.years ? LATER : TELLS) ? null : was;
};
/** It is dark while he sleeps or lies at the doctor, and for a moment while he gets up. */
export const dims = (end: End, t: number): boolean =>
  (end?.kind === "caught" &&
    end.chose !== undefined &&
    (end.chose !== "sorry" || termOf(end) !== null) &&
    t - (end.at ?? t) > FALLS) ||
  (end?.kind === "free" && t - end.since < BLINK) ||
  (end?.kind === "caught" &&
    (end.court === "comes" ? t - end.since > SHOWN : end.court === "hears" && !end.chose && t - end.since < BLINK));
/** It is dark by now, so nobody sees how he gets there. */
export const leaves = (end: End, t: number): boolean =>
  end?.kind === "caught" && end.court === "comes" && t - end.since > SHOWN + BLINK;
const later = (years: number): string => `${years} year${years === 1 ? "" : "s"} later`;
/** The large words while he lies there, and the name of his case in court. */
export const titled = (end: End, style: State["style"] = "today"): string =>
  end?.kind === "free" && end.years
    ? later(end.years)
    : end?.kind !== "caught"
      ? ""
      : termOf(end)?.dies
        ? `Died at ${table.dies}`
        : termOf(end)
          ? later(termOf(end)?.years ?? 0)
          : end.hurt
            ? "Taken out"
            : end.court === "hears"
              ? cityOf(style).versus
              : "Arrested";
export const says = (end: End): string => {
  if (end?.kind === "free" && end.years) return "";
  if (end?.kind === "free")
    return {
      sorry: "Your guns stay with us for a while.",
      jail: "Here are your guns. Mind how you go.",
      up: "Mind how you go.",
    }[end.chose];
  return end?.kind === "lost" ? "Lost them." : "";
};
export interface Asks {
  action: Answer | Ending;
  says: string;
  note?: string;
}
/** The buttons under it. After the answer one of them goes on. */
export const asks = (end: End, t: number): Asks[] => {
  if (end?.kind !== "caught" || end.court === "comes") return [];
  if (termOf(end)?.dies)
    return t - (end.at ?? t) > READY
      ? table.endings.map(({ id, says: name, note }) => ({ action: id, says: name, note }))
      : [];
  if (end.chose) return t - (end.at ?? t) > NEXT ? [{ action: "sorry", says: "Go on" }] : [];
  const inside = ({ years, dies }: Term): string =>
    dies ? "Life in jail." : `${years} year${years === 1 ? "" : "s"} in jail.`;
  if (end.terms)
    return [
      {
        action: "sorry",
        says: "Say sorry",
        note: end.terms.sorry.dies ? inside(end.terms.sorry) : `${inside(end.terms.sorry)} No guns for a while.`,
      },
      {
        action: "jail",
        says: "Not sorry",
        note: end.terms.jail.dies ? inside(end.terms.jail) : `${inside(end.terms.jail)} You keep your guns.`,
      },
    ];
  return end.hurt
    ? [{ action: "sorry", says: "Get up" }]
    : [
        { action: "sorry", says: "Say sorry", note: "Free to go. No guns for a while." },
        { action: "jail", says: "Not sorry", note: "A night in jail. You keep your guns." },
      ];
};
/** The word beside the leaves: how to get away, and that it works. `inside`: in the circle where they look for him. `changed`: he does not look like the one they saw. */
export const hint = ({
  leaves,
  hidden,
  fresh,
  inside = false,
  changed = false,
}: {
  leaves: number;
  hidden: boolean;
  fresh: boolean;
  inside?: boolean;
  changed?: boolean;
}): string =>
  !leaves
    ? ""
    : hidden
      ? changed
        ? "They look for somebody else"
        : inside
          ? "Hide, or leave the red circle"
          : "Stay hidden"
      : fresh
        ? "Get out of their sight"
        : "";
interface Spot {
  x: number;
  y: number;
}
const BEHIND = 2.5,
  AHEAD = 12,
  BROAD = 0.9,
  STEP = 0.5,
  ASIDE = 1.2;
/** Where somebody walks he can stand too: with the street before him, never a wall. Null where neither way along it is open. */
export const outlook = (
  { x, y, face }: Spot & { face: number },
  open: (x: number, y: number) => boolean,
): (Spot & { face: number }) | null => {
  for (const turn of [face, face + Math.PI])
    for (const side of [ASIDE, -ASIDE]) {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        at = { x: x - s * side, y: y + c * side };
      let clear = true;
      for (let d = -BEHIND; clear && d <= AHEAD; d += STEP)
        for (const w of [-BROAD, 0, BROAD]) clear &&= open(at.x + c * d - s * w, at.y + s * d + c * w);
      if (clear) return { ...at, face: turn };
    }
  return null;
};
/** Where he stands free again: some streets away, and as near as that and an open place allow. */
export const release = <T extends Spot, P>(
  places: readonly T[],
  from: Spot,
  least: number,
  place: (p: T) => P | null,
): P | null => {
  const all = places
    .map((p) => ({ p, far: Math.hypot(p.x - from.x, p.y - from.y) }))
    .filter(({ far }) => far > least)
    .sort((a, b) => a.far - b.far);
  for (const { p } of all) {
    const found = place(p);
    if (found) return found;
  }
  return null;
};
