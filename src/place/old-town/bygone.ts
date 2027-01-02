import type { Afar } from "./afar.ts";
import type { Net } from "./net.ts";

export const bygone: {
  net: Net | null;
  track: ((x: number, y: number, room?: number) => boolean) | null;
  afar: Afar | null;
} = { net: null, track: null, afar: null };
