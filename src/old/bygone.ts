import type { Afar } from "./afar.ts";
import type { Net } from "./net.ts";

/** The streets and the railways of 1893 once somebody has been there, for those who must not load them before. `track` says whether a place lies on a railway or within `room` of it, `afar` is for the far ring. */
export const bygone: {
  net: Net | null;
  track: ((x: number, y: number, room?: number) => boolean) | null;
  afar: Afar | null;
} = { net: null, track: null, afar: null };
