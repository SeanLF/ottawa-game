import { readFileSync, writeFileSync } from "node:fs";
import { Quaternion } from "three";
import { bodyOf, keptOf, PEOPLE } from "../../life/people/body.ts";
import { MINE } from "../../life/people/player-model.ts";
import type { Body } from "../../life/people/pose.ts";

type Framed = Body & { turn: Quaternion[] };
const HERS = "Female_Adult_08",
  KIDS = { girl: "Female_Child_01", boy: "Male_Child_01" },
  round = (list: number[]) => list.map((v) => +v.toFixed(5));
const read = (id: string): Framed => {
  const { parents, poses } = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")),
    turn: Quaternion[] = [];
  poses.forEach((p: number[], k: number) => {
    const q = new Quaternion(p[3], p[4], p[5], p[6]).normalize();
    if (parents[k] >= 0) q.premultiply(turn[parents[k]]);
    turn.push(q);
  });
  return { ...bodyOf(id), turn };
};
const his = read(MINE.person),
  hers = read(HERS),
  kids = Object.entries(KIDS).map(([name, id]): [string, Framed] => [name, read(id)]),
  names: string[] = keptOf(his.names),
  of = (b: Framed, n: string) => b.names.indexOf(n);
for (const b of [hers, ...kids.map(([, k]) => k)])
  if (keptOf(b.names).join() !== names.join()) throw new Error("they do not have the same bones");
const above = names.map((n: string) => {
  let up = his.parents[of(his, n)];
  while (up >= 0 && !names.includes(his.names[up])) up = his.parents[up];
  return names.indexOf(his.names[up]);
});
const turned = (b: Framed) => (n: string) => {
  const q = his.turn[of(his, n)].clone().multiply(b.turn[of(b, n)].clone().invert());
  return round([-q.x, -q.z, -q.y, q.w]);
};
const palm = (b: Framed) =>
  ["l", "r"].map((s) => {
    const a = b.rest[of(b, `hand_${s}`)],
      m = b.rest[of(b, `middle_01_${s}`)];
    return round(a.clone().lerp(m, 0.9).toArray());
  });
const eye = (b: Framed) => {
  const l = b.rest[of(b, "eye_l")],
    r = b.rest[of(b, "eye_r")];
  return round(l.clone().add(r).multiplyScalar(0.5).toArray());
};
const side = (b: Framed) => ({ rest: names.map((n) => round(b.rest[of(b, n)].toArray())), palm: palm(b), eye: eye(b) });
const lines = JSON.stringify({
  bones: names,
  above,
  turn: names.map(turned(hers)),
  his: side(his),
  hers: side(hers),
  ...Object.fromEntries(kids.map(([name, b]) => [name, { ...side(b), turn: names.map(turned(b)) }])),
})
  .replaceAll('],"', '],\n"')
  .replaceAll('},"', '},\n"');
writeFileSync(new URL("../../life/people/frame.json", import.meta.url), `${lines}\n`);
