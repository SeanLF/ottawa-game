import { CubicInterpolant, WrapAroundEnding, ZeroSlopeEnding } from "three";
import { z } from "zod";
import raw from "./strokes.json" with { type: "json" };

const n = z.number(),
  amount = n.positive(),
  whole = z.number().int().positive(),
  key = z.array(n).length(13),
  keys = z.array(key).min(1);
const boat = z.strictObject({
  tool: z.enum(["single", "double", "oars"]),
  sits: z.enum(["kneels", "legs", "rows"]),
  seat: z.tuple([n, amount]),
  floor: amount,
  beat: amount,
  out: amount.max(1),
  stays: whole,
  back: z.literal(true).optional(),
  long: z.strictObject({ takes: amount, lays: amount, over: n.nonnegative() }),
  rest: keys,
  pulls: keys,
  over: keys.optional(),
});
const table = z
  .strictObject({
    why: z.string(),
    frames: z.strictObject({ pulls: whole, takes: whole, lays: whole, over: whole }),
    bends: amount,
    /** How large a paddle is for each sort of people. */ sizes: z.record(z.string(), amount),
    /** How fast the crew of a boat that hardly moves paddles against his own beat, and how far away their paddles are still drawn. */ crew: z.strictObject(
      { least: amount.max(1), seen: amount },
    ),
    boats: z.record(z.enum(["canoe", "kayak", "rowing"]), boat),
    tools: z.record(
      z.enum(["single", "double", "oars"]),
      z.strictObject({
        long: amount,
        inner: amount.optional(),
        blade: z.tuple([amount, amount]),
        thick: amount,
        ends: z.union([z.literal(1), z.literal(2)]),
      }),
    ),
  })
  .parse(raw);
const { bends } = table;
export const { frames, boats, tools, sizes, crew } = table;
export type Paddled = keyof typeof boats;
export type Tool = keyof typeof tools;
export type Side = 1 | -1;
/** `stows` is `takes` from its end to its beginning: after he went back, the blade comes out ahead of him. */
export type Act = "rest" | "takes" | "pulls" | "lays" | "over" | "stows";
export const isPaddled = (model: string): model is Paddled => Object.hasOwn(boats, model);
/** Where a paddle is and how he holds it, in metres from the top of his seat: a point of its shaft, the way it goes from there, which way the flat of the blade looks, where each hand is on it, and how his back is. */
export interface Held {
  at: [number, number, number];
  way: [number, number, number];
  flat: [number, number, number];
  left: number;
  right: number;
  lift: number;
  lean: number;
  twist: number;
}
export const holds = (): Held => ({
  at: [0, 0, 0],
  way: [1, 0, 0],
  flat: [0, 1, 0],
  left: 0,
  right: 0,
  lift: 0,
  lean: 0,
  twist: 0,
});

const STRIDE = 12,
  RAD = Math.PI / 180,
  PAIR: readonly Side[] = [1, -1],
  LEFT: readonly Side[] = [1],
  RIGHT: readonly Side[] = [-1];
/** The same key on his other side: what was left is right, and the hands have changed. */
const mirrored = ([x, y, z1, px, py, pz, turn, left, right, lift, lean, twist]: readonly number[]): number[] => [
  -x,
  y,
  z1,
  -px,
  py,
  pz,
  turn,
  right,
  left,
  lift,
  lean,
  -twist,
];
/** The hands of a double blade are on both sides of its middle, and its shaft points to the left in every key. */
const crossed = ([x, y, z1, px, py, pz, turn, left, right, lift, lean, twist]: readonly number[]): number[] => [
  -x,
  y,
  z1,
  x * -1 + (px - x),
  2 * y - py,
  2 * z1 - pz,
  turn,
  -right,
  -left,
  lift,
  lean,
  -twist,
];
const curve = (rows: readonly (readonly number[])[], loops: boolean): CubicInterpolant => {
  const c = new CubicInterpolant(
    Float64Array.from(rows, ([u]) => u),
    Float64Array.from(rows.flatMap((r) => r.slice(1))),
    STRIDE,
    new Float64Array(STRIDE),
  );
  const ending = loops ? WrapAroundEnding : ZeroSlopeEnding;
  (c as { settings: unknown }).settings = { endingStart: ending, endingEnd: ending };
  return c;
};
const made = Object.fromEntries(
  Object.entries(boats).map(([name, row]) => {
    const other = row.tool === "double" ? crossed : mirrored,
      flip = ([u, ...r]: readonly number[]): number[] => [u, ...other(r)],
      start = row.pulls[0].slice(1),
      rest = row.rest[0].slice(1);
    /** A double blade goes on to the other side at the end of a stroke; a single one begins again where it began. */
    const pulls =
        row.tool === "double"
          ? curve([...row.pulls, ...row.pulls.map(flip).map(([u, ...r]) => [u + 1, ...r]), [2, ...start]], true)
          : curve([...row.pulls, [1, ...start]], true),
      out = [...(pulls.evaluate(row.out) as ArrayLike<number> as number[])];
    return [
      name,
      {
        acts: {
          rest: curve(
            [
              [0, ...rest],
              [1, ...rest],
            ],
            false,
          ),
          takes: curve(
            [
              [0, ...rest],
              [1, ...start],
            ],
            false,
          ),
          pulls,
          lays: curve(
            [
              [0, ...out],
              [1, ...rest],
            ],
            false,
          ),
          over: curve([[0, ...out], ...(row.over ?? []), [1, ...other(start)]], false),
        },
      },
    ];
  }),
) as Record<Paddled, { acts: Record<Exclude<Act, "stows">, CubicInterpolant> }>;

/** Where the paddle is at a moment of an act. It writes into `out`, so that nothing is made in a frame. */
export const heldAt = (kind: Paddled, act: Act, side: Side, u: number, out: Held): Held => {
  const got = made[kind].acts[act === "stows" ? "takes" : act].evaluate(
      Math.max(0, Math.min(1, act === "stows" ? 1 - u : u)),
    ) as ArrayLike<number>,
    two = tools[boats[kind].tool].ends === 2,
    turn = got[6];
  const x = got[0] * side,
    y = got[1],
    z1 = got[2],
    px = side > 0 ? got[3] : two ? got[3] - 2 * got[0] : -got[3],
    py = side < 0 && two ? 2 * y - got[4] : got[4],
    pz = side < 0 && two ? 2 * z1 - got[5] : got[5],
    left = side > 0 ? got[7] : two ? -got[8] : got[8],
    right = side > 0 ? got[8] : two ? -got[7] : got[7];
  const dx = px - x,
    dy = py - y,
    dz = pz - z1,
    long = Math.hypot(dx, dy, dz) || 1,
    { at, way, flat } = out,
    up = Math.sin(turn * RAD),
    ahead = Math.cos(turn * RAD);
  way[0] = dx / long;
  way[1] = dy / long;
  way[2] = dz / long;
  const { inner } = tools[boats[kind].tool];
  at[0] = inner ? px - way[0] * inner : x;
  at[1] = inner ? py - way[1] * inner : y;
  at[2] = inner ? pz - way[2] * inner : z1;
  const along = way[1] * up + way[2] * ahead,
    fx = -way[0] * along,
    fy = up - way[1] * along,
    fz = ahead - way[2] * along,
    f = Math.hypot(fx, fy, fz) || 1;
  flat[0] = fx / f;
  flat[1] = fy / f;
  flat[2] = fz / f;
  out.left = left;
  out.right = right;
  out.lift = got[9];
  out.lean = got[10];
  out.twist = got[11] * side;
  return out;
};
/** The end of a blade: of the one that works on this side. */
export const tipOf = (kind: Paddled, { at, way }: Held, side: Side): [number, number, number] => {
  const { long, ends } = tools[boats[kind].tool],
    s = ends === 2 ? side * long : long;
  return [at[0] + way[0] * s, at[1] + way[1] * s, at[2] + way[2] * s];
};
/** How high the water is against the top of the seat. */
export const waterAt = (kind: Paddled, deep: number): number => deep - boats[kind].seat[1];

/** What he does with the paddle now, how far in it he is, and how many strokes he has made on this side. */
export interface Stroke {
  act: Act;
  side: Side;
  u: number;
  made: number;
}
export const idle = (): Stroke => ({ act: "rest", side: 1, u: 0, made: 0 });
const EASES = 0.1;
/** The side for the next stroke: the outer one of a bend, for that is what turns the boat, the inner one when he goes back, and else the other one after a few strokes. */
const sideFor = (
  kind: Paddled,
  { side, made: count }: Pick<Stroke, "side" | "made">,
  go: number,
  turn: number,
): Side => {
  const { tool, stays } = boats[kind];
  if (tool === "double") return -side as Side;
  if (tool === "oars") return side;
  if (Math.abs(turn) > bends) return (Math.sign(turn) * (go < 0 ? -1 : 1)) as Side;
  return count >= stays ? (-side as Side) : side;
};
/** Goes on with the stroke for `dt` seconds. `go`: he pushes ahead or back, `turn`: he steers to the right (more than 0) or left. A stroke that has begun is finished. Says whether a blade went into the water. */
export const stroked = (was: Stroke, kind: Paddled, go: number, turn: number, dt: number): boolean => {
  const { beat, out, long, tool } = boats[kind],
    busy = Math.abs(go) > EASES,
    way = go < -EASES ? -1 : 1,
    double = tool === "double";
  let left = dt,
    dips = false;
  const to = (act: Act, u: number, side = was.side): void => {
    was.act = act;
    was.u = u;
    if (side !== was.side) was.made = 0;
    was.side = side;
  };
  for (let k = 0; left > 1e-6 && k < 8; k += 1) {
    if (was.act === "rest") {
      if (!busy) return dips;
      to("takes", 0);
    }
    if (was.act !== "pulls" && was.act !== "rest") {
      const needs = beat * long[was.act === "stows" ? "takes" : was.act],
        goes = Math.min(left, needs * (1 - was.u));
      was.u += needs ? goes / needs : 1;
      left -= goes;
      if (was.u < 1 - 1e-9) break;
      if (was.act === "lays" || was.act === "stows") {
        to("rest", 0);
        continue;
      }
      /** Back from its beginning, a stroke of a double blade is the end of the one before it, on the other side. */
      const next = was.act === "over" || (double && way < 0) ? (-was.side as Side) : was.side;
      to("pulls", way > 0 ? 0 : 1, next);
      was.made = 0;
      dips ||= way > 0;
      continue;
    }
    /** Ahead he may stop, or change sides, as soon as the blade is out; back he puts it in there. */
    const before = was.u,
      end = way > 0 ? (before < out ? out : 1) : before > out ? out : 0,
      goes = Math.min(left, Math.abs(end - before) * beat);
    was.u += (way * goes) / beat;
    left -= goes;
    if (Math.abs(was.u - end) > 1e-9) break;
    was.u = end;
    if (end === out) {
      if (way < 0) {
        if (!double && sideFor(kind, was, go, turn) !== was.side) {
          to("over", 0);
          continue;
        }
        dips = true;
        was.u = out - 1e-6;
        continue;
      }
      if (!busy) {
        to("lays", 0);
        continue;
      }
      was.made += 1;
      if (!double && sideFor(kind, was, go, turn) !== was.side) {
        to("over", 0);
        continue;
      }
      was.u = out + 1e-6;
    } else if (end === 1) {
      to("pulls", 0, double ? (-was.side as Side) : was.side);
      dips = true;
    } else {
      if (!busy) {
        to("stows", 0);
        continue;
      }
      was.made += 1;
      to("pulls", 1, double ? (-was.side as Side) : was.side);
    }
  }
  return dips;
};

/** The tools somebody has in his hands: one, or an oar on each side. */
export const inHands = (kind: Paddled, side: Side): readonly Side[] =>
  boats[kind].tool === "oars" ? PAIR : side > 0 ? LEFT : RIGHT;
/** The rows of a sheet that somebody of the crew goes through again and again. In a rowboat only one rows. In a canoe the one behind works on the left and the one before him on the right. */
export const lessonOf = (kind: Paddled, n: number): string =>
  boats[kind].tool !== "single" ? kind : `${kind}-${n % 2 ? "right" : "left"}`;
/** Where somebody of the crew is in the stroke, when `round` of his rows are done: from 0 to 1. */
export const strokeAt = (
  kind: Paddled,
  n: number,
  round: number,
  out: { side: Side; u: number },
): { side: Side; u: number } => {
  const r = round - Math.floor(round);
  if (tools[boats[kind].tool].ends === 2) {
    out.side = r < 0.5 ? 1 : -1;
    out.u = (r * 2) % 1;
  } else {
    out.side = n % 2 ? -1 : 1;
    out.u = r;
  }
  return out;
};
/** How many strokes a crew makes against his own when its boat goes at this share of full speed. */
export const crewBeat = (share: number): number => crew.least + (1 - crew.least) * Math.max(0, Math.min(1, share));
