import { all, every, leaves, moves, pauses, shoot } from "./replay-deeds.ts";
import { RING, type Scene, townsfolk } from "./replay-script.ts";

const short = (sorts: Record<string, number>, says = "") => ({ says, together: 4, every: 0.3, sorts });
const won: Scene = {
  name: "held out every wave, then fell",
  seconds: 110,
  numbers: { rest: 7, hearts: 3, placeNear: 120 },
  waves: [short({ shuffler: 2 }), short({ runner: 2 }, "Wave 2. Runners."), short({ big: 1 }, "Wave 3.")],
  setup: (stage) => townsfolk(stage, RING),
  each: (stage, frame) => {
    if (frame % 11 === 0 && frame < 1000) shoot({ part: "head", push: 20 })(stage);
    const at = stage.arms.place;
    if (at && frame > 300 && frame % 190 === 0) moves(at.x - stage.home.x, at.y - stage.home.y)(stage);
    if (frame % 190 === 40 && frame > 300) moves(0, 0)(stage);
  },
};
const third: Scene = {
  name: "starting at the third wave, then bitten",
  seconds: 40,
  query: "?still&zombieWave=3",
  numbers: { hearts: 2 },
  setup: (stage) => townsfolk(stage, RING),
  each: every(45),
};
const quiet: Scene = {
  name: "a quiet start, then beyond the last wave",
  seconds: 45,
  query: "?still&zombieWave=quiet",
  numbers: { rest: 6, hearts: 12 },
  waves: [short({ shuffler: 1 })],
  setup: (stage) => townsfolk(stage, RING),
  each: every(16, () => ({ push: 4 })),
  acts: { 30: pauses(true), 32: pauses(false), 40: all(leaves, leaves) },
};
export const ROUNDS: readonly Scene[] = [won, third, quiet];
