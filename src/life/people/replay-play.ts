import { rowOf } from "./replay-rows.ts";
import type { Scene } from "./replay-script.ts";
import { staged } from "./replay-stage.ts";

export const replay = async (scene: Scene, tell: (rows: string[][]) => void): Promise<void> => {
  const stage = await staged(scene);
  for (let second = 0; second < scene.seconds; second += 1) {
    await scene.acts?.[second]?.(stage);
    const rows: string[][] = [];
    for (let k = 0; k < 10; k += 1) {
      await scene.each?.(stage);
      await stage.run();
      rows.push(rowOf(stage));
    }
    await stage.loads();
    tell(rows);
  }
};
