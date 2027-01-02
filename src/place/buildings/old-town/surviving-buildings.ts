import lasting from "./bake-surviving-buildings.json" with { type: "json" };
import stock from "./house-types.json" with { type: "json" };

const proven = new Set(Object.keys(lasting.stood).map(Number));
export const stood = (own: number): boolean => proven.has(own);
export const missing = ({ own, file }: { own: readonly number[]; file: string }): boolean =>
  own.length ? !own.some(stood) : !stock.stands.some((s) => file.endsWith(s));
