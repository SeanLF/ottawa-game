import { passes } from "../../buildings/passages/index.ts";
import { onWork } from "../../street/furniture/construction-works.ts";
import { stairAt } from "../stairs/index.ts";
import { rampAt } from "../underground/index.ts";

const ROOM = 0.5,
  X = [0, ROOM, -ROOM, 0, 0],
  Y = [0, 0, 0, ROOM, -ROOM];
export const trodden = (x: number, y: number): boolean => {
  if (onWork(x, y)) return true;
  for (let k = 0; k < X.length; k++) {
    const a = x + X[k],
      b = y + Y[k];
    if (stairAt(a, b) !== null || rampAt(a, b) !== null || passes(a, b)) return true;
  }
  return false;
};
