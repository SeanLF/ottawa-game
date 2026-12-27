import { z } from "zod";
import raw from "./left.json" with { type: "json" };

const row = z.strictObject({
  /** Metres from him, and seconds since he got off, before it may go. */ far: z.number().positive(),
  after: z.number().positive(),
  /** More than these do not stand about. */ most: z.number().int().positive(),
});
/** What stands about because of him: what he took and left, what somebody fell off, and his own car, which stays for good. */
export const table = z
  .strictObject({
    sorts: z.strictObject({ took: row, lies: row, own: z.null() }),
    sight: z.strictObject({ close: z.number(), far: z.number(), high: z.number() }),
    blocks: z.strictObject({
      ahead: z.number(),
      aside: z.number(),
      waits: z.number(),
      /** Seconds that others stood behind it until somebody calls a tow truck. */ tow: z.number(),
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
/** Does he have it in view, or is it so near that he would notice? */
export const inView = (me: Eye, o: Spot, { close, far, high } = table.sight): boolean => {
  const d = off(me, o);
  return (
    d < close ||
    (d < far && (me.lift >= high || (o.x - me.x) * Math.cos(me.look) + (o.y - me.y) * Math.sin(me.look) > d * 0.3))
  );
};
/** What may be cleared away now: far, long ago and out of view; when too many stand about, the oldest that he does not see. */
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
/** Who stands behind it in its lane and cannot go on. */
export const behindIt = <T extends Waits>(o: Spot, all: readonly T[], { ahead, aside, waits } = table.blocks): T[] =>
  all.filter((r) => {
    const x = o.x - r.x,
      y = o.y - r.y,
      along = x * r.dx + y * r.dy;
    return r.stuck === true && r.wait > waits && along > 0 && along < ahead && Math.abs(x * r.dy - y * r.dx) < aside;
  });
