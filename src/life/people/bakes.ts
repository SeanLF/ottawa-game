import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.ts";
import { type Body, cell, type Pose } from "./pose.ts";

export interface Act {
  frames: number;
  fps: number;
  speed: number;
}

export const bake = <A extends Record<string, Act>>(
  name: string,
  acts: A,
  poser: (body: Body) => { pose: (act: keyof A, k: number) => Pick<Pose, "at" | "turn"> },
  folk: string,
  out: string = folk,
) => {
  if (existsSync(`${out}/${name}.json`))
    throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
  const tables: Record<string, number[]> = {},
    sorts: Record<string, Partial<Record<keyof A, number[]>>> = {};
  for (const { id } of ["index", "young"].flatMap((list): { id: string }[] =>
    JSON.parse(readFileSync(`${folk}/${list}.json`, "utf8")),
  )) {
    const body = bodyOf(id),
      kept: number[] = keptOf(body.names).map((n: string) => body.names.indexOf(n)),
      { pose } = poser(body),
      own: Partial<Record<keyof A, number[]>> = {},
      rows: number[][] = [],
      sort = id.replace(/_\d+$/, "");
    for (const [act, { frames, fps, speed }] of Object.entries(acts) as [keyof A, Act][]) {
      own[act] = [rows.length, frames, fps, speed];
      for (let k = 0; k < frames; k += 1) {
        const p = pose(act, k);
        rows.push(kept.flatMap((q) => cell(body, p, q)));
      }
    }
    const table = rows.flat();
    if (!tables[sort]) {
      tables[sort] = table;
      sorts[sort] = own;
      writeFileSync(`${out}/${name}-${sort}.pose`, new Uint16Array(table.map(half)));
    } else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004))
      throw new Error(`${id} has another skeleton than the rest of ${sort}`);
  }
  writeFileSync(`${out}/${name}.json`, JSON.stringify(sorts));
  console.log(
    Object.entries(tables)
      .map(([sort, t]) => `${sort} ${t.length * 2} bytes`)
      .join(", "),
  );
};
