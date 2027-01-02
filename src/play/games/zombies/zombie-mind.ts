import type { Dog, Person } from "../../../life/people/person.ts";
import type { Spot } from "..";
import type { Door, Nearing } from "../doorway-shelter.ts";
import type { Kind } from "../game-table.ts";
import type { Fall } from "./death-animations.ts";
import type { Body } from "./gun-state.ts";
import { CALM, type Soul } from "./infection-state.ts";
import type { Act } from "./zombie-animations.ts";

export type Being = Person | Dog;
export interface Mind {
  soul: Soul;
  think: number;
  prey: Being | "player" | null;
  heading: number;
  pace: number;
  lunge: number;
  threat: Spot | null;
  fear: boolean;
  hitting: number;
  bite: boolean;
  shot: boolean;
  hits: number;
  hurt: number;
  stuck: number;
  at: Spot;
  kind: Kind;
  parent?: Person;
  safe: boolean;
  healed: boolean;
  door: Door | null;
  nears: Nearing | null;
  shut: number;
  inside: number;
  duck: number;
  sort: string;
  his: boolean;
  quick: number;
  cries: number;
  sent: boolean;
  left: boolean;
  walk: Act;
  legs: number;
  sank: number;
  jerk: Act;
  kick: Spot;
  fall: Fall;
  turns: number;
  saved: boolean;
}
export interface Target extends Body {
  b: Being;
}
export const THINK = 0.25;
export const isDog = (b: Being): b is Dog => "breed" in b;
export const roll = (b: Being, salt: number): number => (b.own * salt) % 1;

type Born = Pick<Mind, "kind" | "pace" | "safe" | "sort" | "walk">;
export const newMind = (b: Being, { kind, pace, safe, sort, walk }: Born): Mind => ({
  soul: CALM,
  think: roll(b, 0.77) * THINK,
  prey: null,
  heading: b.face,
  pace,
  lunge: -9,
  threat: null,
  fear: false,
  hitting: -9,
  bite: false,
  shot: false,
  hits: 0,
  hurt: -9,
  stuck: 0,
  at: { x: b.x, y: b.y },
  kind,
  safe,
  healed: false,
  door: null,
  nears: null,
  shut: 0,
  inside: Infinity,
  duck: -9,
  sort,
  his: false,
  quick: -9,
  cries: -9,
  sent: false,
  left: false,
  walk,
  legs: 0,
  sank: -9,
  jerk: "jerks-back",
  kick: { x: 0, y: 0 },
  fall: "backs",
  turns: b.face,
  saved: false,
});
