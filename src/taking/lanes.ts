import { empty, net, type Net, route, smoothed, type Spot } from "../player/route.ts";
import { beside, trimmed } from "../road/roads.ts";

export type { Spot };
const STREET = 3,
  SWIFT = 60,
  SLOWEST = 1.6,
  ROUND = 9,
  EVERY = 2,
  JOINS = 9,
  SHARP = 0.6;
/** The lanes that cars drive in, each in its own direction, for the route finder of the map. On a street with more lanes it is the one in the middle, which a siren takes. */
export const lanesOf = ({ ways, trim }: { ways: readonly number[][]; trim: readonly number[] }): Net => {
  const rows: number[][] = [],
    cost: number[] = [];
  for (const [a, b, forth, back, wide, kmh, rank, , , ...at] of ways) {
    if (rank < 0) continue;
    const half = ((forth + back) * wide) / 2,
      turned: number[] = [];
    for (let k = at.length - 2; k >= 0; k -= 2) turned.push(at[k], at[k + 1]);
    for (const [many, other, from, to, line] of [
      [forth, back, a, b, at],
      [back, forth, b, a, turned],
    ] as const) {
      if (!many) continue;
      rows.push([
        STREET,
        from,
        to,
        0,
        ...trimmed(beside(line, (other + 0.5) * wide - half), trim[from] ?? 0, trim[to] ?? 0),
      ]);
      cost.push(Math.min(SLOWEST, Math.max(1, SWIFT / Math.max(kmh, 1))));
    }
  }
  const lanes = net(rows, { ...empty(), lanes: true });
  lanes.edges.forEach((e, k) => {
    e.cost *= cost[k];
  });
  return lanes;
};
/** The way along the lanes, a point every two metres, or null when no lane is near one of the two. It begins at the car itself and joins the lane a little ahead of it. `open`: whether nothing solid is between two places. */
export const wayTo = (
  lanes: Net,
  from: Spot & { face: number },
  to: Spot,
  open?: (a: Spot, b: Spot) => boolean,
  joins = JOINS,
): Spot[] | null => {
  const way = route(lanes, from, to, undefined, open);
  if (!way || way.length < 4) return null;
  let k = 2;
  while (k < way.length - 2 && Math.hypot(way[k] - from.x, way[k + 1] - from.y) < joins) k += 2;
  return smoothed([from.x, from.y, ...way.slice(k)], ROUND, EVERY);
};
/** Whether a lane runs so near to a place. */
export const byLane = ({ edges, near }: Net, { x, y }: Spot, within: number): boolean => {
  for (const id of new Set(
    [-1, 1].flatMap((i) =>
      [-1, 1].flatMap(
        (j) => near.get(`${Math.floor((x + i * within) / 64)},${Math.floor((y + j * within) / 64)}`) ?? [],
      ),
    ),
  )) {
    const { at } = edges[id];
    for (let k = 2; k < at.length; k += 2) {
      const dx = at[k] - at[k - 2],
        dy = at[k + 1] - at[k - 1],
        t = Math.max(0, Math.min(1, ((x - at[k - 2]) * dx + (y - at[k - 1]) * dy) / (dx * dx + dy * dy || 1e-9)));
      if (Math.hypot(x - at[k - 2] - dx * t, y - at[k - 1] - dy * t) < within) return true;
    }
  }
  return false;
};
/** Where the lane that he is in leads, if he goes straight on: a place this many metres ahead of him, and the direction of the lane there. Null where he is in no lane. */
export const onward = (
  { edges, meets, near }: Net,
  from: Spot & { face: number },
  far: number,
  within = 12,
): (Spot & { face: number }) | null => {
  const c = Math.cos(from.face),
    s = Math.sin(from.face);
  let best: { edge: number; s: number; far: number } | null = null;
  for (const id of new Set(
    [-1, 0, 1].flatMap((i) =>
      [-1, 0, 1].flatMap((j) => near.get(`${Math.floor(from.x / 64) + i},${Math.floor(from.y / 64) + j}`) ?? []),
    ),
  )) {
    const { at } = edges[id];
    let run = 0;
    for (let k = 2; k < at.length; k += 2) {
      const dx = at[k] - at[k - 2],
        dy = at[k + 1] - at[k - 1],
        l = Math.hypot(dx, dy) || 1e-6,
        t = Math.max(0, Math.min(1, ((from.x - at[k - 2]) * dx + (from.y - at[k - 1]) * dy) / l / l)),
        d = Math.hypot(from.x - at[k - 2] - dx * t, from.y - at[k - 1] - dy * t);
      if ((dx * c + dy * s) / l > SHARP && d < (best?.far ?? within)) best = { edge: id, s: run + l * t, far: d };
      run += l;
    }
  }
  if (!best) return null;
  let { edge, s: along } = best,
    left = far;
  for (let turn = 0; turn < 40; turn += 1) {
    const e = edges[edge];
    if (e.long - along >= left) {
      let run = 0;
      for (let k = 2; k < e.at.length; k += 2) {
        const dx = e.at[k] - e.at[k - 2],
          dy = e.at[k + 1] - e.at[k - 1],
          l = Math.hypot(dx, dy) || 1e-6;
        if (run + l >= along + left || k === e.at.length - 2) {
          const t = Math.min(1, (along + left - run) / l);
          return { x: e.at[k - 2] + dx * t, y: e.at[k - 1] + dy * t, face: Math.atan2(dy, dx) };
        }
        run += l;
      }
    }
    left -= e.long - along;
    along = 0;
    const next = (meets[e.b] ?? [])
      .map((n) => n >> 1)
      .map((id) => ({ id, on: edges[id].into[0] * e.out[0] + edges[id].into[1] * e.out[1] }))
      .sort((a, b) => b.on - a.on)[0];
    if (!next || next.on < SHARP) return null;
    edge = next.id;
    left = Math.max(
      0,
      left - Math.hypot(edges[edge].at[0] - e.at[e.at.length - 2], edges[edge].at[1] - e.at[e.at.length - 1]),
    );
  }
  return null;
};
/** Places on the lanes round him where a car may come from. `toss` gives numbers from 0 to 1. */
export const entries = (
  { edges, near }: Net,
  him: Spot,
  from: number,
  to: number,
  many: number,
  toss: () => number,
): (Spot & { face: number })[] => {
  const out: (Spot & { face: number })[] = [];
  for (let tries = 0; tries < many * 6 && out.length < many; tries += 1) {
    const way = toss() * Math.PI * 2,
      far = from + toss() * (to - from),
      ids = near.get(
        `${Math.floor((him.x + Math.cos(way) * far) / 64)},${Math.floor((him.y + Math.sin(way) * far) / 64)}`,
      );
    if (!ids) continue;
    const { at } = edges[ids[Math.floor(toss() * ids.length)]],
      k = 2 + 2 * Math.floor(toss() * (at.length / 2 - 1)),
      t = toss(),
      x = at[k - 2] + (at[k] - at[k - 2]) * t,
      y = at[k - 1] + (at[k + 1] - at[k - 1]) * t,
      off = Math.hypot(x - him.x, y - him.y);
    if (off > from * 0.8 && off < to * 1.2)
      out.push({ x, y, face: Math.atan2(at[k + 1] - at[k - 1], at[k] - at[k - 2]) });
  }
  return out;
};
