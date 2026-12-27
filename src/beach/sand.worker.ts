import { planOf } from "./plan";
import { type Beach, edges } from "./shore";

/** The plan of a beach and the map of its water take up to a second, so they are made beside the page. */
export interface Asked {
  beach: Beach;
  around: Beach[];
  x0: number;
  y0: number;
  taken: { x: number; y: number; r: number }[];
}
self.onmessage = ({ data: { beach, around, x0, y0, taken } }: MessageEvent<Asked>): void => {
  const map = edges(around, x0, y0);
  self.postMessage({ x: beach.x, y: beach.y, x0, y0, map, plan: planOf(beach, taken) }, { transfer: [map.buffer] });
};
