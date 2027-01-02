import look from "./look.json" with { type: "json" };
import { housed, type Lot } from "./old-lots.ts";
import { onRailway } from "./railway-layout.ts";
import { type Kerbs, lampsAmong, type Spot } from "./street.ts";
import { inTown } from "./town-limits.ts";

const { apart, beside, homes } = look.lamps;
export const lit = (posts: readonly Spot[], near: Kerbs, lots: readonly Lot[]): Spot[] => {
  const doors = lots.filter(housed).map(({ a, b }): Spot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  return lampsAmong(
    posts.filter(
      ([x, y]) =>
        inTown(x, y) &&
        !onRailway(x, y) &&
        (near(x, y)?.off ?? Infinity) < beside &&
        doors.some(([u, v]) => Math.hypot(u - x, v - y) < homes),
    ),
    apart,
  );
};
