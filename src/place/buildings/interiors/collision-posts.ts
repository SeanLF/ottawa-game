import type { Put } from "./furnish.ts";
import { goods, standing } from "./furniture-collision.ts";

export const ground = (p: Put): Put[] => {
  if (goods.has(p.id)) return standing(goods.get(p.id), p).map((post) => ({ ...p, ...post }));
  return p.hangs ? [] : [p];
};
