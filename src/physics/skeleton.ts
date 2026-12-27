// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, keptOf } from "../people/body.ts";

/** Where the joints of each skeleton are, for src/physics: `node skeleton.ts <folk>`. */
const [folk] = process.argv.slice(2),
  out = new URL("./skeletons.json", import.meta.url),
  sorts = {};
if (!existsSync(folk)) throw new Error(`no folder ${folk}`);
for (const { id } of ["index", "young"].flatMap((list) => JSON.parse(readFileSync(`${folk}/${list}.json`, "utf8")))) {
  const sort = id.replace(/_\d+$/, "");
  if (sorts[sort]) continue;
  const { names, rest } = bodyOf(id);
  sorts[sort] = Object.fromEntries(
    keptOf(names).map((n) => [n, rest[names.indexOf(n)].toArray().map((v) => +v.toFixed(4))]),
  );
}
writeFileSync(out, JSON.stringify(sorts));
