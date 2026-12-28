import { footed } from "../old/drawn.ts";
import { workModel } from "../street/works.ts";
import traffic from "../traffic/traffic.json" with { type: "json" };
import type { Slot } from "./slots.ts";

export interface Now {
  snow: number;
  school: number;
  collecting: boolean;
  works: boolean;
}
const OUT: Record<string, (now: Now) => boolean> = {
  true: () => true,
  snow: ({ snow }) => snow > traffic.ploughs.snow,
  school: ({ school }) => school > 0,
  collection: ({ collecting }) => collecting,
};

export const roamsNow = ({ roams, found }: Pick<Slot, "roams" | "found">, now: Now): boolean =>
  roams !== undefined && OUT[String(roams)](now) && (now.works || !found?.some((model) => workModel(model)));

export const versionOf = (found: readonly string[], snow: number): string =>
  found[1] === `${found[0]}-snow` ? found[footed(0, snow)] : found[0];
