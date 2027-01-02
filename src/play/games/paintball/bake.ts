import { readFileSync, writeFileSync } from "node:fs";
import { bake } from "../../../life/people/bakes.ts";
import { bodyOf } from "../../../life/people/body.ts";
import { ACTS, type Mount, soldier } from "./poses.ts";

const [folk, out = folk, NAME = "paintball-1"] = process.argv.slice(2),
  gear: Record<string, Record<string, (number[] | null)[][]>> = {},
  round = (m: Mount | null) => m && m.map((v) => +v.toFixed(4));
bake(NAME, ACTS, soldier, folk, out);
for (const { id } of JSON.parse(readFileSync(`${folk}/index.json`, "utf8"))) {
  const sort = id.replace(/_\d+$/, "");
  if (gear[sort]) continue;
  const { stand } = soldier(bodyOf(id));
  gear[sort] = Object.fromEntries(
    Object.entries(ACTS).map(([act, { frames }]) => [
      act,
      Array.from({ length: frames }, (_, k) => {
        const { marker, head, trunk } = stand(act as keyof typeof ACTS, k).mounts;
        return [marker, head, trunk].map(round);
      }),
    ]),
  );
}
writeFileSync(`${out}/${NAME}-gear.json`, JSON.stringify(gear));
