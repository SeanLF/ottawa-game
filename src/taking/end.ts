import { cityOf } from "../cities/city.ts";
import { type Ending, table, type Term } from "../life/rules.ts";
import type { State } from "../core/world.ts";

export type Answer = "sorry" | "jail" | "up";
export type End =
  | {
      kind: "caught";
      since: number;
      ride: string;
      hurt?: boolean;
      chose?: Answer;
      at?: number;
      court?: "comes" | "hears";
      terms?: { sorry: Term; jail: Term } | null;
    }
  | { kind: "free"; since: number; chose: Answer; years?: number }
  | { kind: "lost"; since: number }
  | null;
const LEAST = 1.2,
  NEXT = 0.8,
  READS = 8,
  WAITS = 60,
  FALLS = 0.4,
  TELLS = 3.5,
  LATER = 5,
  BLINK = 0.35,
  READY = 1.5,
  SHOWN = 2.4,
  PATIENCE = 9;
export const termOf = (end: End): Term | null =>
  end?.kind === "caught" && end.chose && end.chose !== "up" ? (end.terms?.[end.chose] ?? null) : null;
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
    answer?: Answer | null;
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
export const dims = (end: End, t: number): boolean =>
  (end?.kind === "caught" &&
    end.chose !== undefined &&
    (end.chose !== "sorry" || termOf(end) !== null) &&
    t - (end.at ?? t) > FALLS) ||
  (end?.kind === "free" && t - end.since < BLINK) ||
  (end?.kind === "caught" &&
    (end.court === "comes" ? t - end.since > SHOWN : end.court === "hears" && !end.chose && t - end.since < BLINK));
export const leaves = (end: End, t: number): boolean =>
  end?.kind === "caught" && end.court === "comes" && t - end.since > SHOWN + BLINK;
const later = (years: number): string => `${years} year${years === 1 ? "" : "s"} later`;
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
export const hint = ({
  leaves,
  hidden,
  fresh,
  inside = false,
  leafy = false,
  changed = false,
}: {
  leaves: number;
  hidden: boolean;
  fresh: boolean;
  inside?: boolean;
  leafy?: boolean;
  changed?: boolean;
}): string =>
  !leaves
    ? ""
    : hidden
      ? changed
        ? "They look for somebody else"
        : leafy
          ? "Hidden in the bushes. Stay down"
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
