// @ts-nocheck
import { readFileSync, writeFileSync } from "node:fs";
import { Quaternion } from "three";
import { bodyOf, keptOf, PEOPLE } from "../people/body.ts";
import { MINE } from "../people/mine.ts";

/** The resting skeletons of the grown men and the grown women, the girls and the boys: each of the four sorts shares one. Run: node src/you/bake-frame.ts */
const HERS = "Female_Adult_08",
  KIDS = { girl: "Female_Child_01", boy: "Male_Child_01" },
  round = (list) => list.map((v) => +v.toFixed(5));
const read = (id) => {
  const { parents, poses } = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")),
    turn = [];
  poses.forEach((p, k) => {
    const q = new Quaternion(p[3], p[4], p[5], p[6]).normalize();
    if (parents[k] >= 0) q.premultiply(turn[parents[k]]);
    turn.push(q);
  });
  return { ...bodyOf(id), turn };
};
const his = read(MINE.person),
  hers = read(HERS),
  kids = Object.entries(KIDS).map(([name, id]) => [name, read(id)]),
  names = keptOf(his.names),
  of = (b, n) => b.names.indexOf(n);
for (const b of [hers, ...kids.map(([, k]) => k)])
  if (keptOf(b.names).join() !== names.join()) throw new Error("they do not have the same bones");
const above = names.map((n) => {
  let up = his.parents[of(his, n)];
  while (up >= 0 && !names.includes(his.names[up])) up = his.parents[up];
  return names.indexOf(his.names[up]);
});
/** The files count x, depth, height; the page x, height, depth. That mirrors a turn. */
const turned = (b) => (n) => {
  const q = his.turn[of(his, n)].clone().multiply(b.turn[of(b, n)].clone().invert());
  return round([-q.x, -q.z, -q.y, q.w]);
};
const palm = (b) =>
  ["l", "r"].map((s) => {
    const a = b.rest[of(b, `hand_${s}`)],
      m = b.rest[of(b, `middle_01_${s}`)];
    return round(a.clone().lerp(m, 0.9).toArray());
  });
const eye = (b) => {
  const l = b.rest[of(b, "eye_l")],
    r = b.rest[of(b, "eye_r")];
  return round(l.clone().add(r).multiplyScalar(0.5).toArray());
};
const side = (b) => ({ rest: names.map((n) => round(b.rest[of(b, n)].toArray())), palm: palm(b), eye: eye(b) });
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
writeFileSync(new URL("./frame.json", import.meta.url), `${lines}\n`);
