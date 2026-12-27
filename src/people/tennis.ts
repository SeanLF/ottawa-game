// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.ts";
import { cell } from "./pose.ts";
import { ACTS, player } from "./swings.ts";
import { MOVES } from "./moves.ts";

const [to, NAME] = process.argv.slice(2),
  out = `${to}/folk/${NAME}`;
if (existsSync(`${out}.json`))
  throw new Error(
    `${NAME} is there already and the page may read it: choose a new name here and in src/courts/players.ts`,
  );
const sorts = {},
  held = {},
  round = (list, n = 4) => list.map((q) => +q.toFixed(n));
for (const { id } of JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8"))) {
  const sort = id.replace(/_\d+$/, "");
  if (sorts[sort]) continue;
  const body = bodyOf(id),
    kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
    own = player(body),
    acts = {},
    rows = [],
    rackets = {};
  for (const [name, { frames, fps, speed }] of Object.entries(ACTS)) {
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
      ["forehand", "backhand"].map((name) => {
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
