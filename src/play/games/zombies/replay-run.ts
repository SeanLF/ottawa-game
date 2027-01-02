import { digest } from "../../../base/replay/digest.ts";
import { tells } from "../../../base/replay/processes.ts";
import { page } from "./replay-page.ts";

page(20260701);
const { SCENES } = await import("./replay-scenes.ts"),
  { replay } = await import("./replay-stage.ts"),
  scene = SCENES[Number(process.argv[2])],
  seconds: string[] = [],
  names = new Set<string>();
await replay(scene, (fields) => {
  for (const [name] of fields) names.add(name);
  seconds.push(fields.map(([, state]) => digest(state, 2)[0]).join(""));
});
tells({ name: scene.name, scenes: SCENES.length, data: [], fields: [...names], seconds });
