import rules from "./boaters.json" with { type: "json" };

const [from, to] = rules.winter.huts.months;
export const stand = (month: number): boolean => month >= from || month <= to;
