import rules from "./life.json" with { type: "json" };

const [from, to] = rules.winter.huts.months;
/** The huts are put out before the canal freezes, and are gone when the season is over. */
export const stand = (month: number): boolean => month >= from || month <= to;
