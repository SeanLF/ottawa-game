import look from "./look.json";
import { hush, mayGlow, type Zone, zonesOf } from "./rules";

const zones: Zone[] = [],
  plain: Zone[] = [],
  models = new Set<number>();
type Marks = (Parameters<typeof zonesOf>[0][number] & { own?: number[] })[];
export const quieten = (marks: Marks): void => {
  zones.push(...zonesOf(marks, look.quiet.names));
  plain.push(...zonesOf(marks, look.plain));
  for (const m of marks) for (const o of m.own ?? []) models.add(o);
};
/** Whether a building stands there as a model of its own: its walls are not those of the block. */
export const model = (own: number): boolean => models.has(own);
/** Whether this place lies within so many metres of a memorial, a place of worship or an Indigenous work. */
export const hushed = (x: number, y: number, metres: number): boolean => !mayGlow(zones, metres, x, y);
/** Whether neon may shine here. */
export const bright = (x: number, y: number): boolean => mayGlow(zones, look.quiet.metres, x, y);
export const quiet = (picture: Uint8Array, wide: number, texel: number, x0: number, y0: number): void => {
  hush(picture, wide, texel, x0, y0, zones, look.quiet.metres);
};
/** Whether an advert may hang here: nowhere near a quiet place, and not on Parliament. */
export const advert = (x: number, y: number): boolean => bright(x, y) && mayGlow(plain, 4, x, y);
