import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.ts";
import { MOVES } from "./moves.ts";
import { cell } from "./pose.ts";
import { ACTS, type Act, player } from "./swings.ts";

const [to, NAME] = process.argv.slice(2),
  out = `${to}/folk/${NAME}`;
if (existsSync(`${out}.json`))
  throw new Error(
    `${NAME} is there already and the page may read it: choose a new name here and in src/place/sport/courts/players.ts`,
  );
const SWINGS: ("forehand" | "backhand")[] = ["forehand", "backhand"];
const sorts: Record<string, Record<string, number[]>> = {},
  held: Record<
    string,
    {
      rackets: Record<string, number[][]>;
      swings: Record<string, { frame: number; path: number[][] }>;
    }
  > = {},
  round = (list: number[], n = 4) => list.map((q) => +q.toFixed(n));
for (const { id } of JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8"))) {
  const sort = id.replace(/_\d+$/, "");
  if (sorts[sort]) continue;
  const body = bodyOf(id),
    kept: number[] = keptOf(body.names).map((n: string) => body.names.indexOf(n)),
    own = player(body),
    acts: Record<string, number[]> = {},
    rows: number[][] = [],
    rackets: Record<string, number[][]> = {};
  for (const name of Object.keys(ACTS) as Act[]) {
    const { frames, fps, speed } = ACTS[name];
    const list = Array.from({ length: frames }, (_, k) => own.pose(name, k));
    acts[`tennis-${name}`] = [rows.length, frames, +fps.toFixed(4), speed];
    rows.push(...list.map(({ pose }) => kept.flatMap((q) => cell(body, pose, q))));
    rackets[name] = list.map(({ racket }) => round(racket));
  }
  rackets.jog = Array.from({ length: MOVES.jog.frames }, (_, k) => round(own.running(k)));
  writeFileSync(`${out}-${sort}.pose`, new Uint16Array(rows.flat().map(half)));
  sorts[sort] = acts;
  held[sort] = {
    rackets,
    swings: Object.fromEntries(
      SWINGS.map((name) => {
        const { frame } = own.contact(name);
        return [name, { frame, path: own.path(name).map((p) => round(p, 3)) }];
      }),
    ),
  };
  console.log(
    id,
    rows.length,
    "frames",
    JSON.stringify(
      Object.fromEntries(
        Object.entries(held[sort].swings).map(([k, s]) => [k, [s.frame, s.path[0], s.path[s.path.length - 1]]]),
      ),
    ),
  );
}
writeFileSync(`${out}.json`, JSON.stringify(sorts));
writeFileSync(`${out}-rackets.json`, JSON.stringify(held));
