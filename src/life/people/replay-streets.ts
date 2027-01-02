import { readFileSync } from "node:fs";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { WALKS } from "../traffic/replay-page.ts";

const SHOPS = [
  ["Shawarma Palace", "restaurant"],
  ["Pizza Pizza", "fast_food_restaurant"],
  ["The Lookout", "bar"],
  ["Barefax", "night_club"],
  ["Mercury Lounge", "lounge"],
  ["Stella Luna", "cafe"],
  ["Royal Bank", "bank"],
  ["Rideau Bakery", "bakery"],
  ["Nordstrom", "department_store"],
  ["National Arts Centre", "performing_arts_theatre"],
];

export const signsBy = ({ x, y }: { x: number; y: number }): Sign[] => {
  const signs: Sign[] = [];
  for (const [kind, , , , ...xy] of JSON.parse(readFileSync(WALKS, "utf8")) as number[][]) {
    if (kind === 2 || signs.length >= 120) continue;
    const [ax, ay, bx, by] = xy,
      long = Math.hypot(bx - ax, by - ay);
    if (long < 5 || Math.hypot(ax - x, ay - y) > 110) continue;
    const ux = (bx - ax) / long,
      uy = (by - ay) / long,
      [name, sort] = SHOPS[signs.length % SHOPS.length],
      wide = Math.min(8, long);
    signs.push([ax - uy * 2.5, ay + ux * 2.5, ax - uy * 2.5 + ux * wide, ay + ux * 2.5 + uy * wide, 0, 3, name, sort]);
  }
  return signs;
};
