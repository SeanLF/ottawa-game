import raw from "./vehicle-mix.json" with { type: "json" };

type Shares = Record<string, number>;
const cities: Partial<Record<string, { all: Shares; core: Shares }>> = raw.cities;
export const mixed = (
  kinds: Record<string, number | undefined>,
  style: string,
  [x, y]: ArrayLike<number> & Iterable<number>,
): Shares => {
  const own = cities[style],
    [west, south, east, north] = raw.core;
  const core = x > west && x < east && y > south && y < north;
  return Object.fromEntries(
    Object.entries(kinds).map(([id, share = 0]) => [
      id,
      share * (own?.all[id] ?? 1) * (core ? (own?.core[id] ?? 1) : 1),
    ]),
  );
};
