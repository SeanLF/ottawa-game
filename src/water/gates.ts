import { raise } from "../bridge/raised";
import { world } from "../core/world";
import { bars, slim, stones, walk } from "./crossing.ts";
import type { Row } from "./locks";

const met = new Map<string, Row>(),
  afoot = (): boolean => world.get().ride === "walk";
/** Makes a pair of lock gates something he can walk over, in every version of the city. A block that comes back brings the same gates again. */
export const meet = (row: Row): void => {
  const key = row.join();
  if (!row[10] || met.has(key)) return;
  met.set(key, row);
  raise(stones(row), bars(row));
  raise([walk(row)], [], { alone: true, stands: afoot });
};
/** Is he on the narrow walk over a gate? */
export const narrows = (x: number, y: number): boolean => {
  for (const row of met.values()) if (slim(row, x, y)) return true;
  return false;
};
