import type { Net } from "./net.ts";

/** The streets and the railways of 1893 once somebody has been there, for those who must not load them before. `track` says whether a place lies on a railway. */
export const bygone: { net: Net | null; track: ((x: number, y: number) => boolean) | null } = { net: null, track: null };
