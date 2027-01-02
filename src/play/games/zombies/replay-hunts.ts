import { GRAVE } from "../../police/war-memorial.ts";
import { all, every, leaves, moves, pauses, shoot, vanishes } from "./replay-deeds.ts";
import { family, hounds, posted, type Scene, townsfolk } from "./replay-script.ts";

const solo: Scene = {
  name: "alone until the newcomers kill him",
  seconds: 55,
  best: JSON.stringify({ wave: 3, lasts: 400, hits: 9, run: 2 }),
  setup: (stage) => {
    const { arms } = stage;
    townsfolk(stage, [
      [150, 2],
      [-160, 5],
    ]);
    arms.stock.meal.push({ says: "Maple syrup", gives: { hearts: 2 } });
    arms.stock.mends.push({ says: "First-aid tin", gives: { mends: 3 } });
  },
  acts: { 24: pauses(true), 26: pauses(false), 30: vanishes(true), 32: vanishes(false), 52: leaves, 53: leaves },
};
const infection: Scene = {
  name: "a town that catches it",
  seconds: 55,
  numbers: { hearts: 12 },
  setup: (stage) => {
    townsfolk(stage, [
      [30, 2],
      [34, -4],
      [28, 8],
      [-34, 5],
      [-30, -9],
      [4, 32],
      [-2, -36],
      [38, 12],
      [40, -8],
    ]);
    townsfolk(stage, [
      [-16, -12],
      [-18, 30],
      [18, -24],
      [0, 22],
    ]);
    family(stage, 26, -2);
    family(stage, -26, 0);
    hounds(stage, [
      [31, 0],
      [-31, 2],
      [5, 27],
    ]);
    const pram = stage.company.alight("Female_Adult_09", { x: stage.home.x + 29, y: stage.home.y, z: 0, face: 1 });
    const part = stage.company.parts.get(pram);
    if (part) part.shown = "pram";
  },
  acts: {
    20: moves(-18, -2, 3.1),
    30: moves(2, 2, 0),
    40: moves(20, 16, 1.5),
    44: shoot({ push: 9 }),
    46: all(shoot({ living: true }), shoot({ living: true, soft: "air" })),
  },
};
const dogsAndChildren: Scene = {
  name: "dogs and children, cured and not killed",
  seconds: 50,
  numbers: { hearts: 25 },
  setup: (stage) => {
    hounds(stage, [
      [14, 0],
      [-13, -2],
      [8, -10],
      [16, 8],
      [-7, 12],
    ]);
    family(stage, 11, 3);
    family(stage, -10, -5);
    family(stage, 4, -9);
    townsfolk(stage, [
      [13, -2],
      [-12, 1],
    ]);
  },
  each: (stage, frame) => {
    if (frame > 240 && frame % 25 === 0)
      shoot({ which: (t) => t.size < 0.9, part: frame % 50 ? "head" : "chest" })(stage);
  },
  acts: { 47: leaves },
};
const officers: Scene = {
  name: "officers strike and stand their ground",
  seconds: 45,
  numbers: { hearts: 25 },
  setup: (stage) => {
    posted(stage, 20, 0);
    posted(stage, 18, 4);
    posted(stage, -19, -1);
    posted(stage, 1, -12);
    posted(stage, 12, 12, "rider");
    townsfolk(stage, [
      [24, 1],
      [-22, 0],
      [3, -15],
      [21, 3],
    ]);
    family(stage, -18, 3);
    hounds(stage, [[22, -1]]);
  },
  acts: { 25: moves(-14, -6, 2.4) },
};
const memorial: Scene = {
  name: "nothing at the war memorial",
  seconds: 32,
  at: { x: GRAVE.x + 45, y: GRAVE.y },
  setup: (stage) => {
    townsfolk(stage, [
      [5, 0],
      [8, 3],
      [10, -4],
      [-20, 2],
      [14, 8],
    ]);
    hounds(stage, [[6, 2]]);
  },
  each: every(30),
  acts: { 8: moves(-40, 0, 3), 14: moves(-30, 5), 20: moves(0, 0), 26: moves(-44, 0) },
};
export const HUNTS: readonly Scene[] = [solo, infection, dogsAndChildren, officers, memorial];
