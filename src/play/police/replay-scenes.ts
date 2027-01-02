import { MISHAPS } from "./replay-mishaps.ts";
import { FLEEING } from "./replay-pursuits.ts";
import { fieldOf, rowOf } from "./replay-rows.ts";
import type { Scene } from "./replay-script.ts";
import { staged } from "./replay-stage.ts";
import { TAKING } from "./replay-thefts.ts";

export const SCENES: readonly Scene[] = [...TAKING, ...FLEEING, ...MISHAPS];

export const replay = async (scene: Scene, tell: (fields: [name: string, state: string][]) => void): Promise<void> => {
  const stage = await staged(scene);
  for (let second = 0; second < scene.seconds; second += 1) {
    await scene.acts[second]?.(stage);
    const rows: string[][] = [];
    for (let k = 0; k < 20; k += 1) {
      await stage.run();
      rows.push(rowOf(stage));
    }
    await stage.loads();
    tell(rows[0].map((_, f) => [fieldOf(f), rows.map((r) => r[f]).join()]));
  }
  stage.close();
};
