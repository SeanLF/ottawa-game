import { port } from "../../base/core/system.ts";
import type { Transit } from "./index.ts";

export interface Line {
  rides: () => Transit["rides"];
  posts: (x: number, y: number) => ReturnType<Transit["posts"]>;
  offers: (x: number, y: number) => Iterable<ReturnType<Transit["offers"]> extends Iterable<infer O> ? O : never>;
  step: (dt: number) => void;
}
export const line = port<Line>("line");
