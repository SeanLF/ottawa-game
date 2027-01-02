import { FLIGHTS } from "./replay-flights.ts";
import { ON_FOOT_SCENES } from "./replay-on-foot.ts";
import { RIDES } from "./replay-rides.ts";
import { rowOf } from "./replay-rows.ts";
import type { Scene } from "./replay-script.ts";
import { staged } from "./replay-stage.ts";

export const SCENES: readonly Scene[] = [...ON_FOOT_SCENES, ...RIDES, ...FLIGHTS];

export const replay = async (scene: Scene, tell: (rows: string[][]) => void): Promise<void> => {
  const stage = await staged(scene),
    acts = [...scene.acts].sort(([a], [b]) => a - b);
  let next = 0,
    rows: string[][] = [];
  for (let k = 0; k < scene.seconds * 60; k += 1) {
    while (next < acts.length && acts[next][0] * 60 <= k) acts[next++][1](stage);
    stage.run();
    rows.push(rowOf(stage));
    if (rows.length === 60) {
      tell(rows);
      rows = [];
    }
  }
  stage.close();
};
