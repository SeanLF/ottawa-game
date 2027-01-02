import { Matrix4 } from "three";
import { laden } from "../../life/traffic/wheels.ts";
import { loads } from "./rule.ts";

export const bed = { open: 0, gone: 0, place: new Matrix4() };
export const hauls = (model: string, turn: number): number => (model in loads ? laden(turn, bed.open, bed.gone) : turn);
export const emptied = (model: string): number => (model in loads ? laden(0, 1, 1) : 0);
