import { all, every, leaves, moves, shoot, vanishes } from "./replay-deeds.ts";
import { family, hounds, RING, type Scene, townsfolk } from "./replay-script.ts";

const walls: Scene = {
  name: "walls, doors, the stuck and the lost",
  seconds: 60,
  numbers: { hearts: 40, cap: 7, stranded: 3, hides: 1 },
  setup: (stage) => {
    townsfolk(stage, RING);
    townsfolk(stage, [
      [11, 13],
      [-17, 14],
      [2, -21],
      [27, -4],
      [10, 19],
      [-23, 12],
    ]);
    family(stage, 4, 6);
  },
  acts: {
    6: moves(18, 13, 3.1),
    12: ({ company, home }) => {
      for (const p of company.people.filter((one) => company.parts.get(one)?.habit === "undead"))
        Object.assign(p, { x: home.x + 11, y: home.y + 13 });
    },
    18: moves(-17, 27, 1.6),
    26: moves(2, -28, 4.7),
    34: moves(0, 0, 0),
    42: moves(200, 0, 0),
    50: moves(0, 0, 3),
  },
};
const crawlers: Scene = {
  name: "legs and crawlers",
  seconds: 45,
  numbers: { hearts: 20 },
  setup: (stage) => {
    townsfolk(stage, RING);
    hounds(stage, [[6, -3]]);
  },
  each: every(14, (k) => ({
    part: k % 5 === 4 ? "chest" : "leg",
    push: 1 + (k % 3) * 0.7,
    side: (["left", "right", "middle"] as const)[k % 3],
  })),
};
const plague: Scene = {
  name: "dogs and families caught, some cured",
  seconds: 70,
  numbers: { hearts: 40, turns: 1, longer: 0.5, cap: 60 },
  setup: (stage) => {
    for (const [x, y] of [
      [30, -2],
      [-31, 2],
      [2, 33],
      [-3, -34],
    ] as const) {
      hounds(stage, [
        [x, y],
        [x + 2, y + 2],
        [x - 2, y + 1],
      ]);
      family(stage, x + 1, y - 2);
      family(stage, x - 1, y + 3, "Child_Male_02");
      townsfolk(stage, [[x + 3, y]]);
    }
  },
  each: (stage, frame) => {
    if (frame > 500 && frame % 16 === 0) shoot({ which: (t) => t.size < 0.9, push: 3 })(stage);
    if (frame > 800 && frame % 24 === 8) shoot({ push: 5 })(stage);
  },
  acts: {
    16: all(vanishes(true), ({ company }) => {
      const undead = company.people.filter((one) => company.parts.get(one)?.habit === "undead");
      undead.forEach((p, k) => {
        const dog = company.hounds[(k * 3) % company.hounds.length];
        Object.assign(p, { x: dog.x + 1.5, y: dog.y + (k % 2), face: Math.PI });
      });
    }),
    22: vanishes(false),
    64: moves(8, 2),
    68: leaves,
  },
};
export const CHASES: readonly Scene[] = [walls, crawlers, plague];
