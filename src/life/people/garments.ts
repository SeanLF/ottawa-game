import type { Node } from "three/webgpu";
import { float } from "three/tsl";
import { WORN } from "./clothes.ts";

const layers = [
  { part: 5, bit: WORN.scarf, covered: false },
  { part: 6, bit: WORN.hat, covered: false },
  { part: 7, bit: WORN.hat, covered: false },
  { part: 9, bit: WORN.boots, covered: false },
  { part: 13, bit: WORN.boots, covered: true },
  { part: 14, bit: WORN.hat, covered: true },
] as const;

export const wears = (pieces: Node<"float">, bit: number) => pieces.div(bit).floor().mod(2).greaterThan(0.5);

export const hiddenPart = (part: number, pieces: number) =>
  layers.some((layer) => layer.part === part && ((pieces & layer.bit) !== 0) === layer.covered);

export const hiddenCloth = (part: Node<"float">, pieces: Node<"float">) =>
  layers.reduce((hidden, layer) => {
    const worn = wears(pieces, layer.bit);
    return hidden.or(part.equal(layer.part).and(layer.covered ? worn : worn.not()));
  }, float(0).greaterThan(0));
