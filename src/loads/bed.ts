import { Matrix4 } from "three";
import { laden } from "../traffic/wheels";
import { loads } from "./rule.ts";

/** The truck under him, for whoever draws it: how far it is open and how much of its load is gone, and back from there where it was drawn last. */
export const bed = { open: 0, gone: 0, place: new Matrix4() };
/** The turn of the front wheels of what he drives, with its load. */
export const hauls = (model: string, turn: number): number => (model in loads ? laden(turn, bed.open, bed.gone) : turn);
/** The same for a truck that stands somewhere empty. */
export const emptied = (model: string): number => (model in loads ? laden(0, 1, 1) : 0);
