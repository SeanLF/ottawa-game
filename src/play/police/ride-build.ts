import { rows, type Vehicle } from "../player/move.ts";
import type { Build } from "./ram.ts";

export const build = (ride: Vehicle): Build =>
  ride === "truck" || ride === "bus" || ride === "carriage"
    ? "heavy"
    : rows[ride].engine || rows[ride].motor
      ? "motor"
      : "light";
