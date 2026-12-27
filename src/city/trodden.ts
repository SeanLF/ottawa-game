import { onWork } from "../furniture/works";
import { stairAt } from "../stairs";
import { passes } from "../through";
import { rampAt } from "../under";

const ROOM = 0.5,
  ROUND = [
    [0, 0],
    [ROOM, 0],
    [-ROOM, 0],
    [0, ROOM],
    [0, -ROOM],
  ];
export const trodden = (x: number, y: number): boolean =>
  onWork(x, y) ||
  ROUND.some(([a, b]) => stairAt(x + a, y + b) !== null || rampAt(x + a, y + b) !== null || passes(x + a, y + b));
