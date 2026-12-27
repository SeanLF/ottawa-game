import { z } from "zod";
import raw from "./band.json" with { type: "json" };
import music from "./tunes.json" with { type: "json" };

/** People in ranks who march in step along a way. Nothing here knows a screen, a sound or a body: where everybody is follows from the seconds since the music began. */
const metres = z.number().positive(),
  beats = z.int().nonnegative(),
  spot = z.tuple([z.number(), z.number()]);
export const DOES = ["mace", "pipes", "side", "bass", "tenor", "guard"] as const;
export type Does = (typeof DOES)[number];
export const table = z
  .strictObject({
    why: z.string(),
    step: metres,
    stands: beats.multipleOf(2),
    files: metres,
    ranks: metres,
    round: metres,
    rests: metres,
    falls: metres,
    sees: metres,
    reach: metres,
    months: z.array(z.int().min(1).max(12)),
    hours: z.array(z.number().min(0).max(23)),
    lasts: metres,
    wet: z.number(),
    ways: z.record(z.string(), z.array(spot).min(2)),
    feast: z.strictObject({ month: z.int(), day: z.int(), way: z.string() }),
    people: z
      .array(z.strictObject({ rank: z.number(), file: z.number(), does: z.enum(DOES), body: z.string(), size: metres }))
      .min(1),
  })
  .parse(raw);
export type Marcher = (typeof table.people)[number];
/** Which way somebody looks in the lawn's frame, and where to he goes; without a place he goes back to his own. */
export interface Goes {
  beat: number;
  to?: Spot;
  looks?: number;
}
export type Spot = readonly [number, number];
const piece = z.strictObject({
  clip: z.string(),
  lasts: metres,
  beats: z
    .array(z.number().nonnegative())
    .refine(
      (b) => b.length % 2 === 0 && b.every((t, k) => k === 0 || t > b[k - 1]),
      "an even number of beats, one after the other",
    ),
});
export type Piece = z.infer<typeof piece>;
export const { pieces } = z.strictObject({ why: z.string(), pieces: z.array(piece).min(1) }).parse(music);

/** The way as straight pieces and bends: `bend` is one over the radius, above zero to the left. */
interface Part {
  from: number;
  long: number;
  x: number;
  y: number;
  face: number;
  bend: number;
}
export interface Way {
  parts: Part[];
  long: number;
}
export interface Place {
  x: number;
  y: number;
  face: number /** Of a whole pace: 1 on a straight way, less for whoever walks inside a bend. */;
  pace: number /** How much of the walk there is in his legs. */;
  walks: number;
}
const turnOf = (a: number, b: number): number => {
  const d = b - a;
  return Math.atan2(Math.sin(d), Math.cos(d));
};
export const wayOf = (points: readonly (readonly [number, number])[], round: number): Way => {
  const parts: Part[] = [];
  let long = 0,
    cut = 0;
  const add = (part: Omit<Part, "from">): void => {
    if (part.long < 1e-6) return;
    parts.push({ ...part, from: long });
    long += part.long;
  };
  for (let k = 0; k + 1 < points.length; k += 1) {
    const [a, b, c] = [points[k], points[k + 1], points[k + 2]],
      face = Math.atan2(b[1] - a[1], b[0] - a[0]),
      far = Math.hypot(b[0] - a[0], b[1] - a[1]),
      turn = c ? turnOf(face, Math.atan2(c[1] - b[1], c[0] - b[0])) : 0;
    const room = c ? Math.min(far, Math.hypot(c[0] - b[0], c[1] - b[1])) / 2 : 0,
      next = Math.min(room, round * Math.tan(Math.abs(turn) / 2)),
      x = a[0] + Math.cos(face) * cut,
      y = a[1] + Math.sin(face) * cut;
    add({ long: far - cut - next, x, y, face, bend: 0 });
    if (next > 1e-6) {
      const r = next / Math.tan(Math.abs(turn) / 2);
      add({
        long: r * Math.abs(turn),
        x: b[0] - Math.cos(face) * next,
        y: b[1] - Math.sin(face) * next,
        face,
        bend: Math.sign(turn) / r,
      });
    }
    cut = next;
  }
  return { parts, long };
};
/** Where somebody is who walks `side` metres to the left of the way, so many metres along it. Before its beginning and after its end the way goes straight on. */
export const placeAt = (
  { parts, long }: Way,
  along: number,
  side: number,
  out: Place = { x: 0, y: 0, face: 0, pace: 1, walks: 0 },
): Place => {
  let k = parts.length - 1;
  while (k > 0 && parts[k].from > along) k -= 1;
  const p = parts[k],
    s = along > long && p.bend ? p.long : along - p.from,
    more = along > long && p.bend ? along - long : 0,
    a = p.face + p.bend * s,
    mid = p.bend ? (p.face + a) / 2 : p.face,
    chord = p.bend ? (2 * Math.sin((p.bend * s) / 2)) / p.bend : s;
  out.x = p.x + Math.cos(mid) * chord + Math.cos(a) * more - Math.sin(a) * side;
  out.y = p.y + Math.sin(mid) * chord + Math.sin(a) * more + Math.cos(a) * side;
  out.face = a;
  out.pace = Math.max(0, 1 - p.bend * side);
  return out;
};

/** A piece in which nothing sounds. The beats go on, for the feet. */
const REST = "";
export const restOf = (beats: number, by: Piece): Piece => {
  const each = by.lasts / by.beats.length;
  return { clip: REST, lasts: beats * each, beats: Array.from({ length: beats }, (_, k) => by.beats[0] + k * each) };
};
/** How many beats have sounded at a time, with the part of the next one, and which piece is on. The pieces go round for ever. */
export interface Beat {
  beats: number;
  piece: number;
  into: number;
}
const total = (list: readonly Piece[]): { lasts: number; beats: number } =>
  list.reduce((a, p) => ({ lasts: a.lasts + p.lasts, beats: a.beats + p.beats.length }), { lasts: 0, beats: 0 });
export const beatAt = (list: readonly Piece[], t: number, out: Beat = { beats: 0, piece: 0, into: 0 }): Beat => {
  const all = total(list),
    rounds = Math.floor(Math.max(0, t) / all.lasts);
  let left = Math.max(0, t) - rounds * all.lasts,
    gone = rounds * all.beats,
    k = 0;
  while (k + 1 < list.length && left >= list[k].lasts) {
    left -= list[k].lasts;
    gone += list[k].beats.length;
    k += 1;
  }
  const { beats: at, lasts } = list[k],
    next = list[(k + 1) % list.length].beats[0] + lasts;
  let low = 0,
    high = at.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (at[mid] <= left) low = mid + 1;
    else high = mid;
  }
  const from = low ? at[low - 1] : at[0] - (next - at[at.length - 1]),
    to = low < at.length ? at[low] : next;
  out.beats = gone + low - 1 + Math.min(1, Math.max(0, (left - from) / (to - from)));
  out.piece = k;
  out.into = left;
  return out;
};
/** The end of the first piece that ends at or after this time. */
const endOf = (list: readonly Piece[], t: number): number => {
  const { lasts } = total(list);
  let at = Math.floor(Math.max(0, t) / lasts) * lasts,
    k = 0;
  while (at < t - 1e-6 || at === 0) {
    at += list[k % list.length].lasts;
    k += 1;
  }
  return at;
};

/** They stand still from the beat they arrive until the beat they step off again, and turn on the spot in between: `turned` in radians, to the left. */
interface Stop {
  at: number;
  until: number;
  turned: number;
}
export interface Plan {
  points: readonly Spot[];
  people: readonly Pick<Marcher, "rank">[];
  round: number;
  ranks: number;
  files: number;
  step: number;
  stands: number;
  falls: number;
  stops?: readonly Stop[];
  list: readonly Piece[] /** The pieces are played once, not for ever. */;
  once?: boolean;
}
interface Leg {
  from: number;
  first: number;
  last: number;
  turned: number;
  until: number;
}
/** A whole march. Every leg has an even number of paces, so that both feet end side by side. */
export interface March {
  way: Way;
  legs: Leg[];
  paces: number;
  depth: number;
  plan: Plan /** Seconds: when the last pace is made, when the music ends, and when they fall out. */;
  halts: number;
  quiet: number;
  over: number;
}
export const marchOf = (plan: Plan): March => {
  const { points, people, step, stands, stops = [], list, once, falls } = plan,
    way = wayOf(points, plan.round),
    depth = Math.max(...people.map((p) => p.rank)) * plan.ranks,
    even = (metres: number): number => 2 * Math.floor(metres / step / 2 + 1e-6),
    paces = even(way.long - depth),
    legs: Leg[] = [];
  let from = stands,
    first = 0;
  for (const { at, until, turned } of stops) {
    const last = even(at - depth);
    legs.push({ from, first, last, turned, until });
    from = until;
    first = last;
  }
  legs.push({ from, first, last: paces, turned: 0, until: Infinity });
  let low = 0,
    high = 7200;
  for (let k = 0; k < 40; k += 1) {
    const mid = (low + high) / 2;
    if (beatAt(list, mid).beats < from + paces - first) low = mid;
    else high = mid;
  }
  const quiet = once ? total(list).lasts : endOf(list, high);
  return { way, legs, paces, depth, plan, halts: high, quiet, over: Math.max(quiet, high) + falls };
};
/** What all of them do at a time: how far the last rank has come, where the feet are (two beats for a round of both), how much of the walk there is in them, and how far they have turned on the spot. */
export interface Now {
  along: number;
  beats: number;
  phase: number;
  walks: number;
  turned: number;
  plays: boolean;
  piece: number;
  into: number;
}
export const now0 = (): Now => ({ along: 0, beats: 0, phase: 0, walks: 0, turned: 0, plays: false, piece: 0, into: 0 });
const soft = (t: number): number => {
    const s = Math.min(1, Math.max(0, t));
    return s * s * (3 - 2 * s);
  },
  beat: Beat = { beats: 0, piece: 0, into: 0 },
  /** Beats: a breath before a turn, and how long it takes. */ BREATH = 2,
  TURNS = 2;
const starts = (gone: number, paces: number): number => Math.min(soft(gone * 2), soft((paces - gone) * 2));
export const nowOf = ({ legs, quiet, plan: { list, step } }: March, t: number, out: Now = now0()): Now => {
  const { beats: at, piece: which, into } = beatAt(list, Math.min(t, quiet - 1e-6), beat);
  let k = legs.length - 1;
  while (k > 0 && legs[k].from > at) k -= 1;
  const { from, first, last, turned, until } = legs[k],
    gone = at - from,
    stood = gone - (last - first);
  out.beats = at;
  out.along = (first + Math.min(last - first, Math.max(0, gone))) * step;
  out.walks = starts(gone, last - first);
  out.turned = turned && turned * Math.min(soft((stood - BREATH) / TURNS), soft((until - BREATH - at) / TURNS));
  out.plays = t >= 0 && t < quiet && list[which].clip !== REST;
  out.phase = t >= 0 && t < quiet ? ((at % 4) + 4) % 4 : 0;
  out.piece = which;
  out.into = into;
  return out;
};
/** Where one of them is then, in the ranks. */
export const stand = (
  { way, depth, plan }: March,
  { along, turned, walks }: Pick<Now, "along"> & Partial<Now>,
  { rank, file }: Pick<Marcher, "rank" | "file">,
  out?: Place,
): Place => {
  const place = placeAt(way, along + depth - rank * plan.ranks, file * plan.files, out);
  place.face += turned ?? 0;
  place.walks = walks ?? 0;
  return place;
};
/** How many seconds into the march they first come so near to him: 0 when they never do. */
export const meets = (march: March, him: { x: number; y: number }, near = 55): number => {
  const spot: Place = { x: 0, y: 0, face: 0, pace: 1, walks: 0 };
  for (let t = 0; t < march.halts; t += 1) {
    stand(march, nowOf(march, t), { rank: 0, file: 0 }, spot);
    if (Math.hypot(spot.x - him.x, spot.y - him.y) < near) return t;
  }
  return 0;
};
/** Where somebody is who leaves the ranks alone: he turns, goes straight there in step, and turns to where he looks. `place` is his own place in the ranks and is changed. */
export const alone = (place: Place, goes: readonly Goes[], beats: number, step: number): Place => {
  let { x, y, face } = place,
    at = 0;
  const home = { x, y, face };
  while (at < goes.length && goes[at].beat <= beats) {
    const { beat: from, to, looks } = goes[at],
      [gx, gy] = to ?? [home.x, home.y],
      far = Math.hypot(gx - x, gy - y),
      paces = Math.max(2, 2 * Math.ceil(far / step / 2 - 1e-6)),
      gone = beats - from,
      way = far > 0.01 ? Math.atan2(gy - y, gx - x) : face,
      end = looks ?? home.face;
    if (gone < paces) {
      const u = gone / paces;
      Object.assign(place, {
        x: x + (gx - x) * u,
        y: y + (gy - y) * u,
        face: face + turnOf(face, way) * soft(gone),
        walks: starts(gone, paces),
        pace: far / paces / step,
      });
      return place;
    }
    face = way + turnOf(way, end) * soft(gone - paces);
    x = gx;
    y = gy;
    at += 1;
    if (!to && gone >= paces + 1) {
      x = home.x;
      y = home.y;
      face = home.face;
    }
  }
  if (at)
    Object.assign(place, { x, y, face, ...(at === goes.length && !goes[at - 1].to ? {} : { walks: 0 }), pace: 1 });
  return place;
};
