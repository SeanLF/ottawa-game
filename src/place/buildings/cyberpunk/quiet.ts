import look from "./look.json" with { type: "json" };
import { hush, mayGlow, type Zone, zonesOf } from "./rules.ts";

const zones: Zone[] = [],
  plain: Zone[] = [],
  models = new Set<number>();
type Marks = (Parameters<typeof zonesOf>[0][number] & { own?: number[] })[];
export const quieten = (marks: Marks): void => {
  zones.push(...zonesOf(marks, look.quiet.names));
  plain.push(...zonesOf(marks, look.plain));
  for (const m of marks) for (const o of m.own ?? []) models.add(o);
};
export const model = (own: number): boolean => models.has(own);
export const hushed = (x: number, y: number, metres: number): boolean => !mayGlow(zones, metres, x, y);
export const bright = (x: number, y: number): boolean => mayGlow(zones, look.quiet.metres, x, y);
export const quiet = (picture: Uint8Array, wide: number, texel: number, x0: number, y0: number): void => {
  hush(picture, wide, texel, x0, y0, zones, look.quiet.metres);
};
export const advert = (x: number, y: number): boolean => bright(x, y) && mayGlow(plain, 4, x, y);
