import list from "./disabled-species.json" with { type: "json" };

export const away: ReadonlySet<string> = new Set(list);
export const present = <T>(all: readonly T[], kindOf: (one: T) => string | undefined): T[] =>
  all.filter((one) => {
    const kind = kindOf(one);
    return kind === undefined || !away.has(kind);
  });
