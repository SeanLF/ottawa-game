import { z } from "zod";
import { CUTS } from "../people/clothes.ts";
import raw from "./guards.json" with { type: "json" };

const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  span = z.tuple([z.number(), z.number()]),
  at = z.array(z.tuple([z.number(), z.number(), z.number()])).min(1),
  when = { months: span.optional(), hours: span.optional(), dream: z.boolean().optional() };
/** Who stands guard where, in which dress and when. `more` is how many leaves more a deed costs before their eyes. */
export const table = z
  .strictObject({
    numbers: z.strictObject({
      room: z.number(),
      eyes: z.number(),
      close: z.number(),
      walks: z.number(),
      back: z.number(),
    }),
    dress: z.record(
      z.string(),
      z.strictObject({
        bodies: z.array(z.string()).min(1),
        suit: z.string(),
        cut: z.enum(CUTS).optional(),
        coat: colour.optional(),
        boots: colour.optional(),
        legs: z.number().int().optional(),
        gloves: z.boolean().optional(),
        sentry: z.boolean().optional(),
      }),
    ),
    /** The cars of each service; the paint also says which livery it wears, see livery.ts. */
    cars: z.record(z.string(), z.strictObject({ model: z.string(), paint: colour, says: z.string() })),
    places: z.record(
      z.string(),
      z.strictObject({
        more: z.number().int().nonnegative(),
        posts: z.array(
          z.discriminatedUnion("kind", [
            z.strictObject({ kind: z.literal("stands"), dress: z.string(), at, ...when }),
            z.strictObject({ kind: z.literal("walks"), dress: z.string(), at: at.length(2), ...when }),
            z.strictObject({ kind: z.literal("car"), car: z.string(), at, ...when }),
          ]),
        ),
      }),
    ),
  })
  .parse(raw);
export interface Now {
  month: number;
  hour: number;
  dream: boolean;
}
/** One guard or one car: `to` is the other end of a walk. */
export interface Post {
  key: string;
  kind: "stands" | "walks" | "car" /** A row of `dress`, or of `cars`. */;
  dress: string;
  n: number;
  more: number;
  x: number;
  y: number;
  face: number;
  to: { x: number; y: number } | null;
  months?: readonly [number, number];
  hours?: readonly [number, number];
  dream: boolean;
}
export const POSTS: readonly Post[] = Object.entries(table.places).flatMap(([place, { more, posts }]) =>
  posts.flatMap((p, k) =>
    (p.kind === "walks" ? p.at.slice(0, 1) : p.at).map(
      ([x, y, face], n): Post => ({
        key: `${place} ${k} ${n}`,
        kind: p.kind,
        dress: p.kind === "car" ? p.car : p.dress,
        n: n + k,
        more,
        x,
        y,
        face,
        to: p.kind === "walks" ? { x: p.at[1][0], y: p.at[1][1] } : null,
        months: p.months,
        hours: p.hours,
        dream: p.dream ?? false,
      }),
    ),
  ),
);
/** Whether that post is manned now. */
export const manned = ({ months, hours, dream }: Post, now: Now): boolean =>
  dream === now.dream &&
  (!months || (Math.round(now.month) >= months[0] && Math.round(now.month) <= months[1])) &&
  (!hours || (now.hour >= hours[0] && now.hour < hours[1]));
interface Spot {
  x: number;
  y: number;
}
export interface Step {
  act: "stand" | "walk";
  pace: number;
  to?: [number, number];
}
const HERE = 0.7,
  TURNED = 0.12,
  SLOW = 0.02;
/** What a guard does next: he goes to and fro, or stands at his post and goes back to it when he has been away. `away` says that he is on his way to the far end. */
export const beat = (
  p: Spot & { face: number },
  post: Pick<Post, "x" | "y" | "face" | "to">,
  away: boolean,
  { walks, back }: { walks: number; back: number },
): { step: Step; away: boolean } => {
  const goal = post.to && away ? post.to : post,
    dx = goal.x - p.x,
    dy = goal.y - p.y,
    far = Math.hypot(dx, dy);
  if (far > HERE) return { step: { act: "walk", pace: post.to ? walks : back, to: [dx, dy] }, away };
  if (post.to) return { step: { act: "stand", pace: 0 }, away: !away };
  const turn = Math.atan2(Math.sin(post.face - p.face), Math.cos(post.face - p.face));
  return {
    step:
      Math.abs(turn) > TURNED
        ? { act: "stand", pace: SLOW, to: [Math.cos(post.face), Math.sin(post.face)] }
        : { act: "stand", pace: 0 },
    away,
  };
};
