import path from "node:path";
import { digest } from "../../base/replay/digest.ts";
import { asked, CITY, PAGE } from "../../life/traffic/replay-page.ts";
import { page } from "./replay-page.ts";

page(20260616);
const { SCENES, replay } = await import("./replay-scenes.ts"),
  scene = SCENES[Number(process.argv[2])],
  seconds: string[] = [],
  names = new Set<string>();
await replay(scene, (fields) => {
  for (const [name] of fields) names.add(name);
  seconds.push(fields.map(([, state]) => digest(state, 2)[0]).join(""));
});
const data = [...asked]
  .filter(([file]) => file === CITY || /rides[\\/][^\\/]+\.json$/.test(file))
  .map(([file, bytes]) => `${path.relative(PAGE, file)} ${digest(bytes.toString("base64"), 16)}`);
const told = { name: scene.name, scenes: SCENES.length, data, fields: [...names], seconds };
process.stdout.write(`\n${JSON.stringify(told)}\n`, () => process.exit(0));
