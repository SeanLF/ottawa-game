import { z } from "zod";
import { type Blueprint, type Box, placed } from "./blueprint.ts";
import type { Point } from "./plan.ts";
import raw from "./sights.json" with { type: "json" };

type Window = Blueprint["windows"][number];
type Side = Window["side"];
export interface Sight {
  en: string;
  fr: string;
  at: Point;
}
/** A small plate under a window: how far along the wall its middle is, in the frame of the house. */
export interface Plate {
  en: string;
  fr: string;
  side: Side;
  along: number;
}
export const { sights } = z
  .strictObject({
    why: z.string(),
    sights: z.array(
      z.strictObject({ en: z.string().min(1), fr: z.string().min(1), at: z.tuple([z.number(), z.number()]) }),
    ),
  })
  .parse(raw);
/** How wide a plate is, and how much room each one has on the sill. */
export const PLATE = 0.72,
  ROOM = 0.78;

/** Where the line from the middle of a room to a place goes through its walls. */
const through = ([x0, y0, x1, y1]: Box, [x, y]: Point): { side: Side; along: number } => {
  const mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    dx = x - mx,
    dy = y - my,
    across = Math.abs(dx) * (y1 - y0) > Math.abs(dy) * (x1 - x0),
    t = across ? (x1 - x0) / 2 / Math.abs(dx) : (y1 - y0) / 2 / Math.abs(dy);
  return across
    ? { side: dx > 0 ? "right" : "left", along: my + dy * t }
    : { side: dy > 0 ? "back" : "front", along: mx + dx * t };
};
/** Every sight gets its plate under the window through which one sees it, in the order in which they stand out there, and none lies on another. */
export const platesOf = (
  h: Pick<Blueprint, "at" | "facing" | "windows">,
  room: { id: string; box: Box },
  all: readonly Sight[] = sights,
): Plate[] => {
  const { own } = placed(h),
    panes = h.windows.filter((w) => w.room === room.id),
    seen = all.map((s) => {
      const { side, along } = through(room.box, own(...s.at)),
        pane = panes.filter((w) => w.side === side).sort((a, b) => Math.abs(a.at - along) - Math.abs(b.at - along))[0];
      if (!pane) throw new Error(`no window towards ${s.en}`);
      return { ...s, side, along, pane };
    });
  return panes.flatMap((pane) => {
    const here = seen.filter((s) => s.pane === pane).sort((a, b) => a.along - b.along),
      n = here.length,
      most = pane.half - PLATE / 2,
      places = here.map((s) => Math.max(pane.at - most, Math.min(pane.at + most, s.along)));
    for (let k = 1; k < n; k += 1) places[k] = Math.max(places[k], places[k - 1] + ROOM);
    const over = Math.max(0, (places[n - 1] ?? 0) - pane.at - most);
    for (let k = n - 1, top = pane.at + most; k >= 0 && over; k -= 1, top -= ROOM) places[k] = Math.min(places[k], top);
    return here.map(({ en, fr, side }, k) => ({ en, fr, side, along: places[k] }));
  });
};
