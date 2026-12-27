import type { Piece, Put } from "./furnish.ts";
import type { Plan, Point, Segment } from "./plan.ts";
import { boxOf, paged, type Premise } from "./premises.ts";
import table from "./premises.json" with { type: "json" };
import sizes from "./doors.json" with { type: "json" };

const {
    aisle: AISLE,
    start: START,
    queue: QUEUE,
    keeper: KEEPER,
    gap: GAP,
    seats: SEATS,
    sill: SILL,
    cross: CROSS,
    corner: CORNER,
  } = table.layout,
  { open: OPEN, out: OUT, run: RUN } = table.door,
  { pier: PIER, art: ART } = table,
  ALONG = new Set(["dine", "dine_two", "dine_free", "bed_home"]),
  TOUCH = 0.04,
  GLASS = 0.1,
  MIDDLE = 1.5,
  LINE = 1;
/** Which way a thing looks, in the frame of the room. */
type Way = "door" | "in" | "left" | "right";
const TURN: Record<Way, number> = { in: 0, right: -Math.PI / 2, door: Math.PI, left: Math.PI / 2 };
/** The level of every room behind a shop front. No other house has it, so that one knows where he was when the page comes back. */
export const LEVEL = 70;
/** How far the glass stands before the wall, and where the way in begins behind it. */
export const glassAt = -OUT,
  sillAt = sizes.front - OUT;
const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = <T>(all: readonly T[], k: number): T => all[((k % all.length) + all.length) % all.length];
/** The colours of a shop, always the same ones for the same shop. */
export const coloursOf = ({
  kind,
  seed,
}: Pick<Premise, "kind" | "seed">): { wall: string; floor: "wood" | "slabs"; tone: string } => {
  const [floor, tone] = table.floors[pick(kind.floors, seed >>> 7)];
  return { wall: table.walls[pick(kind.walls, seed >>> 3)], floor: floor as "wood" | "slabs", tone };
};

/** Everything that stands in a shop: shelves or tables along its walls, rows in the middle with ways between them, the counter before the back wall, and the window. */
export const layout = (p: Premise, pieces: readonly Piece[]): Put[] => {
  const known = new Map(pieces.map((q) => [q.id, q])),
    of = (ids: readonly string[]): Piece[] => ids.flatMap((id) => known.get(id) ?? []),
    chance = lots((p.seed % 2147483000) + 1),
    { half: H, deep: D, kind } = p,
    out: Put[] = [],
    turned = chance() < 0.5 ? -1 : 1;
  const put = (q: Piece, x: number, y: number, way: Way, up = 0, size?: number): void => {
    const [px, py] = paged(p, x * turned, y),
      s = size ?? 1,
      look: Way = turned < 0 && (way === "left" || way === "right") ? (way === "left" ? "right" : "left") : way;
    out.push({
      id: q.id,
      x: px,
      y: py,
      z: p.street + up,
      turn: p.facing + TURN[look],
      r: Math.min(0.75, Math.max(q.size[0], q.size[2]) / 2) * s,
      w: q.size[0] * s,
      d: q.size[2] * s,
      ...(size && { size }),
    });
  };
  const hang = (q: Piece, x: number, y: number, way: Way, up: number): void => {
    put(q, x, y, way, up);
    Object.assign(out[out.length - 1], { r: 0, hangs: true });
  };
  /** Things side by side from the left, as many as there is room for. */
  const line = (list: readonly Piece[], room: number, once: boolean): Piece[] => {
    const got: Piece[] = [];
    let left = room;
    for (let k = 0; list.length && k < (once ? list.length : 40); k += 1) {
      const q = list[k % list.length];
      if (q.size[0] <= left) {
        got.push(q);
        left -= q.size[0] + GAP;
      } else if (!once) break;
    }
    return got;
  };
  const back = line(of(kind.behind), H * 2 - 0.1, false),
    deepest = Math.max(0, ...back.map((q) => q.size[2])),
    wideOf = (l: readonly Piece[]): number => l.reduce((n, q) => n + q.size[0] + GAP, -GAP);
  let x = -wideOf(back) / 2;
  for (const q of back) {
    put(q, x + q.size[0] / 2, D - q.size[2] / 2 - TOUCH, "door");
    x += q.size[0] + GAP;
  }
  const bar = line(of(kind.counter), H * 2 - 0.75, true),
    thick = Math.max(0, ...bar.map((q) => q.size[2])),
    at = D - deepest - KEEPER - thick / 2;
  x = -wideOf(bar) / 2;
  for (const q of bar) {
    put(q, x + q.size[0] / 2, at, "door");
    x += q.size[0] + GAP;
  }
  const end = at - thick / 2 - QUEUE,
    sides = of(kind.sides),
    across = (q: Piece): number => (ALONG.has(q.id) ? q.size[0] : q.size[2]),
    along = (q: Piece): number => (ALONG.has(q.id) ? q.size[2] : q.size[0]),
    deep = Math.max(0, ...sides.map(across)),
    table1 = sides.some((q) => ALONG.has(q.id)),
    both = H * 2 - deep * 2 >= AISLE + (table1 ? 0.15 : 0),
    start = sillAt + CORNER;
  const wall = (side: -1 | 1): void => {
    let y = start,
      k = Math.floor(chance() * sides.length);
    for (; sides.length; k += 1) {
      const q = sides[k % sides.length],
        long = along(q);
      if (y + long > end + (table1 ? 0 : 0.5)) break;
      put(q, side * (H - across(q) / 2 - TOUCH), y + long / 2, ALONG.has(q.id) ? "door" : side < 0 ? "right" : "left");
      y += long + (table1 ? SEATS : GAP);
    }
  };
  wall(-1);
  if (both) wall(1);
  const art = of(kind.art ?? []),
    [over] = of(kind.over ? [kind.over] : []);
  for (const side of [-1, 1])
    if (art.length)
      for (let y = start + 0.9, k = Math.floor(chance() * art.length); y < end; y += ART.each, k += 1) {
        const q = art[k % art.length];
        hang(
          q,
          side * (H - q.size[2] / 2 - 0.01),
          y,
          side < 0 ? "right" : "left",
          q.id === "poster" ? ART.poster : ART.up,
        );
      }
  if (over && ART.over + over.size[1] < p.high - 0.04) hang(over, 0, D - over.size[2] / 2 - 0.01, "door", ART.over);
  const rows = of(kind.rows).filter((q) => q.size[1] < p.high - 0.1),
    left = -H + deep,
    room = H * 2 - deep * (both ? 2 : 1),
    fits = rows.filter((q) => room >= Math.min(across(q), q.size[0]) + AISLE * 2);
  if (fits.length) {
    const wide = Math.max(...fits.map(across)),
      n = Math.max(1, Math.floor((room - AISLE) / (wide + AISLE))),
      way = (room - n * wide) / (n + 1);
    for (let j = 0; j < n; j += 1) {
      const mid = left + way * (j + 1) + wide * (j + 0.5);
      let y = Math.abs(mid) < MIDDLE ? START : start + 0.6,
        run = 0;
      for (let k = Math.floor(chance() * fits.length) + j; ; k += 1) {
        const q = fits[k % fits.length],
          long = along(q);
        if (run && run + long > CROSS) {
          y += AISLE;
          run = 0;
        }
        if (y + long > end) break;
        put(q, mid, y + long / 2, ALONG.has(q.id) ? "door" : j % 2 ? "left" : "right");
        const more = long + (ALONG.has(q.id) ? SEATS : GAP);
        y += more;
        run += more;
      }
    }
  }
  const show = of(kind.window),
    bay = H - PIER - OPEN;
  for (const side of [-1, 1]) {
    const q = show.length ? show[(side > 0 ? 1 : 0) % show.length] : null,
      tall = sillAt - GLASS * 2;
    if (!q) continue;
    const size = Math.min(1, tall / q.size[2], (bay - GLASS) / q.size[0]),
      n = Math.max(1, Math.floor(bay / (q.size[0] * size + 0.25)));
    if (size > 0.45)
      for (let k = 0; k < n; k += 1) put(q, side * (OPEN + (bay * (k + 0.5)) / n), sillAt / 2, "door", SILL, size);
  }
  return out;
};
const segment = (p: Premise, ax: number, ay: number, bx: number, by: number): Segment => [
  ...paged(p, ax, ay),
  ...paged(p, bx, by),
];
/** The plan that the walk rules, the door, the staff and the map ask. */
export const planOf = (p: Premise, puts: readonly Put[]): Plan => {
  const { half: H, deep: D, street, high, name, kind, facing } = p,
    out: Point = [-Math.cos(facing), -Math.sin(facing)],
    floor = { outer: boxOf(p), holes: [] },
    ring = [segment(p, -H, 0, -H, D), segment(p, -H, D, H, D), segment(p, H, D, H, 0)],
    bay = H - PIER;
  const front = [segment(p, -H, sillAt, -OPEN, sillAt), segment(p, OPEN, sillAt, H, sillAt)];
  return {
    name,
    half: 1.1,
    ramps: [],
    outline: [boxOf(p)],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
    doors: [
      { at: paged(p, 0, sillAt), out, level: LEVEL, street, to: name, half: bay, open: OPEN, high: p.head, run: RUN },
    ],
    stories: [
      {
        level: LEVEL,
        floor: street,
        ceiling: street + high,
        plates: [floor],
        over: [],
        holes: [],
        walls: [],
        rails: [],
        ways: [],
        rooms: [
          {
            name,
            line: LINE,
            kind: kind.trade || kind.id,
            group: kind.group,
            area: H * 2 * D,
            at: paged(p, 0, D / 2),
            floor: [floor],
            solid: ring,
            glass: front,
            front: [],
            door: segment(p, -OPEN, sillAt, OPEN, sillAt),
            shut: false,
            puts,
          },
        ],
      },
    ],
  };
};
