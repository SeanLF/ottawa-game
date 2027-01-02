import { wrap } from "../../base/core/angle-wrap.ts";
import { WORN } from "../../life/people/clothes.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Person } from "../../life/people/person.ts";
import type { Part } from "../games/zombies/gun-state.ts";
import { rules } from "./pursuit.ts";

const { bodies, suit, cut, cloth } = rules.tactical.dress,
  NAMED = `-${suit}`,
  HEX = Number.parseInt(cloth.slice(1), 16);
const shields = new WeakSet<Person>();
let asked: Folk | null = null,
  ready: string[] = [];
export const kits = (crowd: Folk): void => {
  if (asked === crowd) return;
  asked = crowd;
  ready = [];
  Promise.all(
    bodies.map((b) => crowd.hire(b, suit, { cut, wear: [HEX, HEX, HEX, WORN.hat + WORN.boots + WORN.gloves] })),
  ).then(
    (all) => {
      ready = all;
    },
    (e: unknown) => {
      console.warn("no tactical unit", String(e));
    },
  );
};
export const member = (n: number): string | null => ready[n % Math.max(1, ready.length)] ?? null;
export const carries = (p: Person, n: number): void => {
  if (n % 2 === 0) shields.add(p);
};
export const shielded = (p: Person): boolean => shields.has(p);
export const tactical = (name: string): boolean => name.endsWith(NAMED);
const HALF = 1.05;
export const armoured = (p: Person, name: string, part: Part, from: { x: number; y: number }): number => {
  if (!tactical(name)) return 1;
  const way = Math.atan2(from.y - p.y, from.x - p.x) - p.face;
  if (part !== "leg" && shielded(p) && Math.abs(wrap(way)) < HALF) return 0;
  return part === "leg" ? 1 : rules.tactical.vest;
};
