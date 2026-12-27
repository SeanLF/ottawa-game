import type { Put } from "./furnish.ts";
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";
import table from "./washrooms.json" with { type: "json" };

/** What a room has that no shop has: walls that hold him but are drawn with a thing, doorways without a leaf, and mirrors. */
export interface Fitted {
  holds: Segment[];
  ways: Segment[];
  high: number;
  mirrors: Segment[];
  mirror: readonly number[];
}
const {
    least: LEAST,
    most: MOST,
    margin: MARGIN,
    entrance: ENTRANCE,
    lobby: LOBBY,
    family: FAMILY,
    way: WAY,
    high: HIGH,
    stall: STALL,
    accessible: WIDE,
    basin: BASIN,
    mirror: MIRROR,
    signs: SIGNS,
    names: NAMES,
  } = table,
  STEP = 0.25,
  INNER = 0.08,
  /** With fewer places than this the men's side has stalls only. */ FEW = 3;
const long = ([ax, ay, bx, by]: Segment): number => Math.hypot(bx - ax, by - ay);

/** The largest box behind the door that lies in the room: from where to where along the front, and how deep. */
const boxOf = (r: Room, at: (u: number, v: number) => Point): { from: number; to: number; deep: number } | null => {
  const reach = (v: number, way: 1 | -1): number => {
    let u = 0;
    while (Math.abs(u) < 30 && on(r.floor, ...at(u + way * STEP, v))) u += way * STEP;
    return Math.abs(u);
  };
  let best: { from: number; to: number; deep: number } | null = null,
    left = 30,
    right = 30;
  for (let v = STEP; v <= MOST[1] + MARGIN && on(r.floor, ...at(0, v)); v += STEP) {
    left = Math.min(left, reach(v, -1));
    right = Math.min(right, reach(v, 1));
    const deep = v - MARGIN,
      wide = Math.min(MOST[0], left + right - MARGIN * 2);
    if (deep < LEAST[1] || wide < LEAST[0] || (best && (best.to - best.from) * best.deep >= wide * deep)) continue;
    const from = Math.max(-left + MARGIN, Math.min(-wide / 2, right - MARGIN - wide));
    best = { from, to: from + wide, deep };
  }
  return best;
};

/** One washroom: a lobby behind an open entrance, a side for women and one for men with a wide stall each, and a family room between them. */
const fitted = (r: Room, s: Story): { room: Room; story: Pick<Story, "walls" | "labels"> } | null => {
  const front = r.front.reduce<Segment | null>((a, b) => (!a || long(b) > long(a) ? b : a), null);
  if (!front || !r.door) return null;
  const l = long(front),
    mid: Point = [(r.door[0] + r.door[2]) / 2, (r.door[1] + r.door[3]) / 2],
    fx = (front[2] - front[0]) / l,
    fy = (front[3] - front[1]) / l,
    way = on(r.floor, mid[0] - fy * 0.5, mid[1] + fx * 0.5) ? 1 : -1,
    ux = fx * way,
    uy = fy * way,
    n: Point = [-uy, ux];
  const at = (u: number, v: number): Point => [mid[0] + ux * u + n[0] * v, mid[1] + uy * u + n[1] * v],
    line = (a: number, b: number, c: number, d: number): Segment => [...at(a, b), ...at(c, d)],
    box = boxOf(r, at);
  if (!box) return null;
  const { from, to, deep } = box,
    centre = (from + to) / 2,
    wide = (to - from - FAMILY.wide) / 2,
    half = ENTRANCE / 2,
    inward = Math.atan2(n[1], n[0]),
    along = Math.atan2(uy, ux),
    ends = [front[0], front[2]].map((x, k) => (x - mid[0]) * ux + ([front[1], front[3]][k] - mid[1]) * uy);
  const solid: Segment[] = [
      line(from, INNER, -half, INNER),
      line(half, INNER, to, INNER),
      line(from, INNER, from, LOBBY),
      line(to, INNER, to, LOBBY),
    ],
    holds: Segment[] = [],
    ways: Segment[] = [],
    mirrors: Segment[] = [],
    puts: Put[] = [],
    labels: NonNullable<Story["labels"]> = [];
  const put = (id: string, u: number, v: number, turn: number, w: number, d: number, more: Partial<Put> = {}): void => {
    const [x, y] = at(u, v);
    puts.push({ id, x, y, z: s.floor, turn, r: Math.min(0.75, Math.max(w, d) / 2), w, d, hangs: true, ...more });
  };
  const sign = (name: string, u: number, v: number, size: number): void => {
    labels.push({
      seg: line(u - size / 2, v, u + size / 2, v),
      out: [-n[0], -n[1]],
      low: SIGNS.low,
      high: SIGNS.high,
      name,
      size: SIGNS.size,
    });
  };
  const cuts: [number, number][] = [[centre - FAMILY.open / 2, centre + FAMILY.open / 2]];
  const many = Math.min(STALL.most, Math.floor((deep - LOBBY - WIDE.wide) / STALL.wide)),
    end = LOBBY + WIDE.wide + many * STALL.wide,
    line1 = wide - STALL.deep,
    beside = line1 - BASIN.deep >= BASIN.aisle;
  for (const e of [-1, 1] as const) {
    const u = (p: number): number => centre + e * (FAMILY.wide / 2 + p),
      over = (a: number, b: number, c: number, d: number): Segment => line(u(a), LOBBY + b, u(c), LOBBY + d),
      inner = e > 0 ? along + Math.PI : along,
      closed = e < 0 || many < FEW ? many : Math.floor(many / 2),
      far = end - LOBBY;
    cuts.push([Math.min(u(WAY.from), u(WAY.from + WAY.open)), Math.max(u(WAY.from), u(WAY.from + WAY.open))]);
    solid.push(over(wide, 0, wide, far), over(0, far, wide, far), over(0, 0, 0, far));
    sign(e < 0 ? NAMES.women : NAMES.men, u(WAY.from + WAY.open / 2), LOBBY - 0.04, 2.1);
    put(`wash_wide_${e < 0 ? "a" : "b"}`, u(wide), LOBBY + WIDE.wide / 2, inner, WIDE.wide, STALL.deep);
    put("wash_bowl", u(wide), LOBBY + WIDE.wide - 0.5, inner, 0.4, 0.7, { r: 0.3 });
    holds.push(
      over(line1, 0, line1, WIDE.from),
      over(line1, WIDE.from + WIDE.open, line1, WIDE.wide),
      over(line1, WIDE.wide, wide, WIDE.wide),
    );
    labels.push({
      seg: over(line1, 0.1, line1, WIDE.wide - 0.1),
      out: [Math.cos(inner), Math.sin(inner)],
      low: 2.06,
      high: 2.24,
      name: NAMES.accessible,
      size: 0.17,
    });
    for (let k = 0; k < many; k += 1)
      put(
        k < closed ? "wash_stall" : "wash_urinal",
        u(wide),
        LOBBY + WIDE.wide + (k + 0.5) * STALL.wide,
        inner,
        STALL.wide,
        k < closed ? STALL.deep : 0.42,
      );
    if (closed)
      holds.push(
        over(line1, WIDE.wide, line1, WIDE.wide + closed * STALL.wide),
        over(line1, WIDE.wide + closed * STALL.wide, wide, WIDE.wide + closed * STALL.wide),
      );
    if (closed < many) holds.push(over(wide - 0.45, WIDE.wide + closed * STALL.wide, wide - 0.45, far));
    const room = beside ? far - BASIN.from - 0.7 : line1 - 0.1,
      basins = Math.min(BASIN.most, Math.floor(room / BASIN.wide)),
      start = beside ? BASIN.from : (line1 - basins * BASIN.wide) / 2,
      stop = start + basins * BASIN.wide;
    for (let k = 0; k < basins; k += 1) {
      const q = start + (k + 0.5) * BASIN.wide;
      if (beside) put("wash_basin", u(0), LOBBY + q, inner + Math.PI, BASIN.wide, BASIN.deep);
      else put("wash_basin", u(q), end, inward + Math.PI, BASIN.wide, BASIN.deep);
    }
    if (beside) {
      holds.push(
        over(BASIN.deep, start, BASIN.deep, stop),
        over(0, start, BASIN.deep, start),
        over(0, stop, BASIN.deep, stop),
      );
      mirrors.push(over(0.03, start + 0.04, 0.03, stop - 0.04));
      put("wash_dry", u(0), LOBBY + stop + 0.35, inner + Math.PI, 0.4, 0.3);
    } else {
      holds.push(over(0, far - BASIN.deep, line1, far - BASIN.deep));
      mirrors.push(over(start + 0.04, far - 0.03, stop - 0.04, far - 0.03));
      put("wash_dry", u(0), LOBBY + far - BASIN.deep - 0.45, inner + Math.PI, 0.4, 0.3);
    }
  }
  const back = Math.min(LOBBY + FAMILY.deep, end),
    left = centre - FAMILY.wide / 2,
    right = centre + FAMILY.wide / 2;
  solid.push(line(left, back, right, back));
  sign(NAMES.family, centre, LOBBY - 0.04, 2.1);
  put("wash_bowl", left + 0.62, back, inward + Math.PI, 0.4, 0.7, { r: 0.3 });
  put("wash_bars", left, back - 0.45, along, 0.9, 0.1);
  put("wash_basin", right, LOBBY + 0.75, along + Math.PI, BASIN.wide, BASIN.deep);
  put("wash_change", right, back - 0.75, along + Math.PI, 0.9, 0.56);
  put("wash_leaf", left, LOBBY + 0.72, along, FAMILY.open, 0.08);
  mirrors.push(line(right - 0.03, LOBBY + 0.39, right - 0.03, LOBBY + 1.11));
  holds.push(
    line(right - BASIN.deep, LOBBY + 0.35, right - BASIN.deep, back),
    line(right - BASIN.deep, LOBBY + 0.35, right, LOBBY + 0.35),
  );
  cuts.sort((a, b) => a[0] - b[0]);
  let last = from;
  for (const [a, b] of cuts) {
    solid.push(line(last, LOBBY, a, LOBBY));
    ways.push(line(a, LOBBY, b, LOBBY));
    last = b;
  }
  solid.push(line(last, LOBBY, to, LOBBY));
  if (to - from > 10)
    for (const u of [from + 0.62, to - 0.62]) put("planter", u, 1.15, inward + Math.PI, 1.224, 1.105, { hangs: false });
  const [low, high] = ends[0] < ends[1] ? ends : [ends[1], ends[0]],
    gate = line(-half, 0, half, 0);
  return {
    room: {
      ...r,
      at: at(0, LOBBY / 2),
      shut: false,
      door: gate,
      front: [gate],
      glass: [],
      solid,
      puts,
      fitted: { holds, ways, high: HIGH, mirrors, mirror: MIRROR },
    },
    story: { walls: [line(low, 0, -half, 0), line(half, 0, high, 0)], labels },
  };
};

/** The plan with rooms behind the signs that say "Washrooms". One that is too small for them stays shut. */
export const washed = (plan: Plan): Plan => ({
  ...plan,
  stories: plan.stories.map((s) => {
    const walls = [...s.walls],
      labels = [...(s.labels ?? [])],
      rooms = s.rooms.map((r) => {
        const made = r.group === "toilets" && r.shut ? fitted(r, s) : null;
        if (!made) return r;
        walls.push(...made.story.walls);
        labels.push(...(made.story.labels ?? []));
        return made.room;
      });
    return { ...s, rooms, walls, labels };
  }),
});
