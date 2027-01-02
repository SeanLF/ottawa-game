import { createHash } from "node:crypto";
import path from "node:path";
import { digest } from "../../base/replay/digest.ts";
import { tells } from "../../base/replay/processes.ts";
import { asked, CITY, PAGE, WALKS } from "../traffic/replay-page.ts";
import { page } from "./replay-page.ts";

page(20261230);
const { SCENES } = await import("./replay-scenes.ts"),
  { replay } = await import("./replay-play.ts"),
  { FIELDS } = await import("./replay-rows.ts"),
  scene = SCENES[Number(process.argv[2])],
  seconds: string[] = [];
await replay(scene, (rows) => {
  seconds.push(
    FIELDS.map((_, f) => {
      const hash = createHash("sha256");
      for (const row of rows) hash.update(row[f]);
      return hash.digest("base64url").slice(0, 2);
    }).join(""),
  );
});
const data = [...asked]
  .filter(([file]) => file === CITY || file === WALKS || /folk[\\/][^\\/]+\.json$/.test(file))
  .map(([file, bytes]) => `${path.relative(PAGE, file)} ${digest(bytes.toString("base64"), 16)}`);
tells({ name: scene.name, scenes: SCENES.length, data, fields: [...FIELDS], seconds });
