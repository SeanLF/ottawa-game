import { existsSync, statSync, writeFileSync } from "node:fs";
import { writer } from "../../../tools/models/glb.ts";
import { lighter, winter } from "./coats.ts";
import { io } from "./gltf-source.ts";
import table from "./wardrobe.json" with { type: "json" };

const [to, ...only] = process.argv.slice(3),
  write = writer(io, true),
  people: Record<
    string,
    {
      cut?: string;
      cold?: string;
      hat?: string | boolean;
      shawled?: boolean;
      shawl?: boolean;
      gown?: number;
      knee?: number;
    }
  > = table.olden.people;
export const outfit = (id: string, cold: boolean) => {
  const own = people[id],
    child = /Child/.test(id);
  return /^Female/.test(id)
    ? {
        gown: 0.095,
        shaft: 0.3,
        belt: !cold,
        scarf: false,
        puffed: child ? 0.022 : cold ? 0.03 : 0.045,
        ...own,
        cut: cold ? "mantle" : "bodice",
      }
    : { trousers: true, ...own, ...(own.knee && { shaft: own.knee + 0.02 }), cut: (cold ? own.cold : own.cut) ?? "" };
};
if (import.meta.main)
  for (const [name, cold] of [
    ["old-3", false],
    ["old-4", true],
  ] satisfies [string, boolean][]) {
    if (existsSync(`${to}/${name}.json`))
      throw new Error(`${name} is there already and the page may read it: choose a new name here and in clothes.ts`);
    const skulls: Record<string, { skull: number[] }> = {};
    for (const id of only.length ? only : Object.keys(people)) {
      const m = winter(id, outfit(id, cold)),
        told = [];
      skulls[id] = { skull: m.skull };
      for (const [level, goal, error, loose] of [
        ["near", 7000, 0.01, false],
        ["far", 1500, 0.2, true],
      ] satisfies [string, number, number, boolean][]) {
        const path = `${to}/${id}-${name}-${level}.glb`;
        told.push(
          `${level} ${await write(path, m.at, m.up, m.extra, lighter(m, goal, error, loose))} tris ${(statSync(path).size / 1e3).toFixed(0)} KB`,
        );
      }
      console.log(name, id, `body ${m.kept} + clothes ${m.made}`, told.join("; "));
    }
    if (!only.length) writeFileSync(`${to}/${name}.json`, JSON.stringify(skulls));
  }
