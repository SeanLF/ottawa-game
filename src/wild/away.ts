import list from "./away.json" with { type: "json" };

/** Kinds that are drawn but not good enough yet: none of them lives in the city and no search row leads to them. A kind comes back when its name leaves away.json. */
export const away: ReadonlySet<string> = new Set(list);
/** Without those that are away. */
export const present = <T>(all: readonly T[], kindOf: (one: T) => string | undefined): T[] =>
  all.filter((one) => {
    const kind = kindOf(one);
    return kind === undefined || !away.has(kind);
  });
