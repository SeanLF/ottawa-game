import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { builder } from "./shapes.ts";

export type Builder = ReturnType<typeof builder>;
type Three = [number, number, number];
interface Rounded {
  size: Three;
  at: Three;
  radius: number;
  part?: number;
}
export const rounded = (b: Builder, color: string, { size, at, radius, ...o }: Rounded) => {
  if (b.fine) b.add(new RoundedBoxGeometry(...size, 2, radius), color, { ...o, m: b.at(...at) });
  else b.box(...size, color, ...at, o);
};
