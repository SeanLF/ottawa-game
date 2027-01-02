import { world } from "../../base/core/world-settings.ts";
import type { Opening, Stage } from "./replay-stage.ts";

export type Act = (stage: Stage) => void;
export interface Scene extends Opening {
  name: string;
  seconds: number;
  acts: readonly (readonly [second: number, act: Act])[];
}

export const press =
  (...codes: string[]): Act =>
  (stage) =>
    stage.down(...codes);
export const release =
  (...codes: string[]): Act =>
  (stage) =>
    stage.up(...codes);
export const jump: Act = ({ note, walker }) => note("jump", walker.jump());
export const crouch: Act = ({ note, walker, down }) => {
  down("KeyC");
  note("crouches", walker.crouches());
};
export const bail: Act = ({ note, walker }) => note("bail", walker.bail());
export const set =
  (settings: NonNullable<Opening["settings"]>): Act =>
  () => {
    world.set(settings);
  };
export const held = (code: string, from: number, to: number): [number, Act][] => [
  [from, press(code)],
  [to, release(code)],
];
