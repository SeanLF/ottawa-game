import { z } from "zod";
import raw from "./despawn-rules.json" with { type: "json" };

const row = z.strictObject({
  far: z.number().positive(),
  after: z.number().positive(),
  most: z.number().int().positive(),
});
export const table = z
  .strictObject({
    sorts: z.strictObject({ took: row, lies: row, own: z.null() }),
    sight: z.strictObject({ close: z.number(), far: z.number(), high: z.number() }),
    blocks: z.strictObject({
      ahead: z.number(),
      aside: z.number(),
      waits: z.number(),
      tow: z.number(),
    }),
  })
  .parse(raw);
export type Sort = keyof typeof table.sorts;
interface Eye {
  x: number;
  y: number;
  look: number;
  lift: number;
}
interface Spot {
  x: number;
  y: number;
}
export interface Stay {
  sort: Sort;
  since: number;
  thing: Spot;
}
const off = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
export const inView = (me: Eye, o: Spot, { close, far, high } = table.sight): boolean => {
  const d = off(me, o);
  return (
    d < close ||
    (d < far && (me.lift >= high || (o.x - me.x) * Math.cos(me.look) + (o.y - me.y) * Math.sin(me.look) > d * 0.3))
  );
};
export const mayGo = <T extends Stay>(all: readonly T[], me: Eye, t: number): T[] =>
  (Object.keys(table.sorts) as Sort[]).flatMap((sort) => {
    const rule = table.sorts[sort];
    if (!rule) return [];
    const mine = all.filter((s) => s.sort === sort).sort((a, b) => a.since - b.since),
      hidden = mine.filter((s) => !inView(me, s.thing)),
      over = Math.max(0, mine.length - rule.most);
    return hidden.filter((s, k) => k < over || (off(me, s.thing) > rule.far && t - s.since > rule.after));
  });
interface Waits extends Spot {
  dx: number;
  dy: number;
  wait: number;
  stuck?: boolean;
}
export const behindIt = <T extends Waits>(o: Spot, all: readonly T[], { ahead, aside, waits } = table.blocks): T[] =>
  all.filter((r) => {
    const x = o.x - r.x,
      y = o.y - r.y,
      along = x * r.dx + y * r.dy;
    return r.stuck === true && r.wait > waits && along > 0 && along < ahead && Math.abs(x * r.dy - y * r.dx) < aside;
  });
