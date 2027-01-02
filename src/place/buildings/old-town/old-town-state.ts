import type { Afar } from "./distant-view.ts";
import type { Net } from "./street-net.ts";

export const bygone: {
  net: Net | null;
  track: ((x: number, y: number, room?: number) => boolean) | null;
  afar: Afar | null;
} = { net: null, track: null, afar: null };
