import type { Folk, Person } from "../people/folk";
import { WORN } from "../people/clothes.ts";
import type { Part } from "../games/zombies/gun.ts";
import { rules } from "./pursuit.ts";

const { bodies, suit, cut, cloth } = rules.tactical.dress,
  NAMED = `-${suit}`,
  HEX = Number.parseInt(cloth.slice(1), 16);
/** Those of the tactical unit who carry a shield. They walk up to him and do not shoot. */
const shields = new WeakSet<Person>();
let asked: Folk | null = null,
  ready: string[] = [];
/** Has their clothes ready before they are needed. */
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
/** Who gets out as number `n`; nobody while the clothes are on their way. */
export const member = (n: number): string | null => ready[n % Math.max(1, ready.length)] ?? null;
export const carries = (p: Person, n: number): void => {
  if (n % 2 === 0) shields.add(p);
};
export const shielded = (p: Person): boolean => shields.has(p);
export const tactical = (name: string): boolean => name.endsWith(NAMED);
const HALF = 1.05;
/** What is left of a blow for one of them: a shield before him stops it, unless it meets his legs, and the vest and the helmet take a part. */
export const armoured = (p: Person, name: string, part: Part, from: { x: number; y: number }): number => {
  if (!tactical(name)) return 1;
  const way = Math.atan2(from.y - p.y, from.x - p.x) - p.face;
  if (part !== "leg" && shielded(p) && Math.abs(Math.atan2(Math.sin(way), Math.cos(way))) < HALF) return 0;
  return part === "leg" ? 1 : rules.tactical.vest;
};
