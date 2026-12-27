import { within } from "../design/polygon.ts";
import limits from "../old/limits.json" with { type: "json" };
import { marked } from "../road/roads.ts";
import { streetAt, type Named } from "../road/streets.ts";
import { byGrave } from "../taking/grave.ts";
import type { Spot } from "./index.ts";
import { placeRules } from "./register.ts";

export interface Place extends Spot {
  name: string;
}
const hill = [limits.open["Parliament Hill"] as [number, number][]];

/** Beside the Tomb no game is played. */
export const solemn = (at: Spot): boolean => byGrave(at);
/** Round the memorial and on the Hill a game goes on, but no shot of his touches a passer-by. */
export const shielded = (at: Spot): boolean => byGrave(at, placeRules.memorial) || within(hill, at.x, at.y);

export const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);

export interface Streets {
  walks: readonly number[][];
  names: Named[];
  built: (x: number, y: number) => boolean;
  free: (x: number, y: number) => boolean;
  water: (x: number, y: number) => boolean;
  highway: (x: number, y: number) => boolean;
}

const REACHES = [60, 120, 240, 480, 960];
/** Where a game goes on, for somebody who stands beside the Tomb: about the nearest street outside it. */
export const wayOut = (site: Streets, from: Spot): Place | null => {
  for (const far of REACHES) {
    const at = choosePlace(site, from, [0, far]);
    if (at) return at;
  }
  return null;
};

export const choosePlace = (
  site: Streets,
  from: Spot,
  [near, far]: readonly [number, number],
  visited: readonly Spot[] = [],
  reachable: (p: Spot) => boolean = () => true,
): Place | null => {
  const preference = (near + far) / 2;
  let best: Place | null = null,
    cost = Infinity;
  for (const [kind, , , , ...line] of site.walks) {
    if (kind > 1 || line.length < 4) continue;
    if (
      !line.some(
        (x, i) =>
          i >= 2 &&
          i % 2 === 0 &&
          Math.min(x, line[i - 2]) <= from.x + far &&
          Math.max(x, line[i - 2]) >= from.x - far &&
          Math.min(line[i + 1], line[i - 1]) <= from.y + far &&
          Math.max(line[i + 1], line[i - 1]) >= from.y - far,
      )
    )
      continue;
    const { long } = marked(line, []);
    const { cut } = marked(
      line,
      Array.from({ length: Math.floor(long / placeRules.sample) }, (_, i) => (i + 1) * placeRules.sample),
    );
    for (let i = 0; i < cut.length; i += 2) {
      const at = { x: cut[i], y: cut[i + 1] },
        span = distance(at, from),
        price = Math.abs(span - preference);
      if (
        span < near ||
        span > far ||
        price >= cost ||
        solemn(at) ||
        visited.some((p) => distance(p, at) < placeRules.separation)
      )
        continue;
      if (
        !site.built(at.x, at.y) ||
        !site.free(at.x, at.y) ||
        site.water(at.x, at.y) ||
        site.highway(at.x, at.y) ||
        !reachable(at)
      )
        continue;
      const name = streetAt(site.names, at.x, at.y);
      if (name) {
        best = { ...at, name };
        cost = price;
      }
    }
  }
  return best;
};
