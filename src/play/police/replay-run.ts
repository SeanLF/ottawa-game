import path from "node:path";
import { digest } from "../../base/replay/digest.ts";
import { asked, CITY, PAGE } from "../../life/traffic/replay-page.ts";
import { page } from "./replay-page.ts";

page(20260616);
const { SCENES, replay } = await import("./replay-scenes.ts"),
  [share, shares] = process.argv.slice(2).map(Number),
  scenes: Record<string, string[]> = {},
  names = new Set<string>();
for (const scene of SCENES.filter((_, k) => k % shares === share)) {
  const seconds: string[] = [];
  await replay(scene, (fields) => {
    for (const [name] of fields) names.add(name);
    seconds.push(fields.map(([, state]) => digest(state, 2)[0]).join(""));
  });
  scenes[scene.name] = seconds;
}
const data = [...asked]
  .filter(([file]) => file === CITY || /rides[\\/][^\\/]+\.json$/.test(file))
  .map(([file, bytes]) => `${path.relative(PAGE, file)} ${digest(bytes.toString("base64"), 16)}`);
process.stdout.write(`\n${JSON.stringify({ data, fields: [...names], scenes })}\n`, () => process.exit(0));
