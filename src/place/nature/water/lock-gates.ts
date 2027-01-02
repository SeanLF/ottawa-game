import { world } from "../../../base/core/world-settings.ts";
import { raise } from "../../ground/bridges/raised-surfaces.ts";
import { bars, slim, stones, walk } from "./lock-crossing.ts";
import type { Row } from "./locks.ts";

const met = new Map<string, Row>(),
  afoot = (): boolean => world.get().ride === "walk";
export const meet = (row: Row): void => {
  const key = row.join();
  if (!row[10] || met.has(key)) return;
  met.set(key, row);
  raise(stones(row), bars(row));
  raise([walk(row)], [], { alone: true, stands: afoot });
};
export const narrows = (x: number, y: number): boolean => {
  for (const row of met.values()) if (slim(row, x, y)) return true;
  return false;
};
