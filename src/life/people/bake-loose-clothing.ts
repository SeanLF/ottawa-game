import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Vector3 } from "three";
import { bodyOf, keptOf } from "./body.ts";
import { io } from "./gltf-source.ts";
import { caster, PIECE } from "./tailor.ts";

const [to] = process.argv.slice(2),
  NAME = "packs-1",
  STEPS = 10,
  FROM = -30,
  TO = 170,
  RAD = Math.PI / 180,
  read = (name: string): { id: string }[] => JSON.parse(readFileSync(`${to}/folk/${name}.json`, "utf8")),
  LOOSE: number[] = [PIECE.hood, PIECE.fur, PIECE.scarf, PIECE.pom];
if (existsSync(`${to}/folk/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in props.ts`);
const trunkOf = async (file: string, neck: Vector3, wide: number) => {
  const at: number[] = [],
    loose: boolean[] = [],
    index: number[] = [],
    point: number[] = [],
    uv: number[] = [];
  for (const node of (await io.read(file)).getRoot().listNodes())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const m = node.getWorldMatrix(),
        base = at.length / 3,
        [P, U, G] = ["POSITION", "TEXCOORD_0", "_GARB"].map((n) => p.getAttribute(n)),
        I = p.getIndices();
      if (!P || !U || !I) continue;
      for (let k = 0; k < P.getCount(); k += 1) {
        const [x, y, z] = P.getElement(k, point),
          [u, v] = U.getElement(k, uv),
          g = G ? G.getScalar(k) : 0,
          now = [0, 1, 2].map((q) => m[q] * x + m[4 + q] * y + m[8 + q] * z + m[12 + q]);
        at.push(...now);
        loose.push(
          LOOSE.includes(g) || (g < 1 && u > 2 / 3 && v > 0.5) || now[1] > neck.y + 0.03 || Math.abs(now[0]) > wide,
        );
      }
      for (let k = 0; k < I.getCount(); k += 3) {
        const t = [0, 1, 2].map((q) => base + I.getScalar(k + q));
        if (!t.some((q) => loose[q])) index.push(...t);
      }
    }
  return caster(new Float32Array(at), index);
};
const people: Record<string, (number | null)[][]> = {};
let bone = -1;
for (const { id } of [...read("index"), ...read("young")]) {
  const body = bodyOf(id),
    rest = (n: string) => body.rest[body.names.indexOf(n)],
    neck = rest("neck_01"),
    mid = rest("spine_04"),
    wide = rest("upperarm_l").x,
    size = Math.max(0.8, Math.sqrt((neck.y - mid.y) / 0.275)),
    beside = 0.43 * wide;
  bone = keptOf(body.names).indexOf("spine_05");
  people[id] = [];
  for (const coat of ["", "-coat-3"]) {
    const cast = await trunkOf(`${to}/folk/${id}${coat}-near.glb`, neck, wide),
      way = (a: number) => new Vector3(0, Math.sin(a * RAD), Math.cos(a * RAD)),
      from = new Vector3(beside, mid.y, mid.z),
      reach = (a: number) => cast(from, way(a), 0.33);
    const raw = Array.from({ length: STEPS }, (_, k) => reach(FROM + ((TO - FROM) * k) / (STEPS - 1))),
      found = (k: number, d: number): number | null => {
        let q = k;
        while (q >= 0 && q < STEPS && raw[q] === null) q += d;
        return raw[q] ?? null;
      };
    const round: (number | null)[] = raw.map((r, k) => {
      if (r !== null) return r;
      const [a, b] = [found(k, -1), found(k, 1)];
      return a === null ? b : b === null ? a : (a + b) / 2;
    });
    const back = Math.max(...[150, 160, 170, 180, 190, 200].map((a) => (reach(a) ?? 0) * -Math.cos(a * RAD))),
      side = cast(new Vector3(0, mid.y - 0.06, mid.z), new Vector3(1, 0, 0), wide, true) ?? wide * 0.8;
    people[id].push(
      [mid.y, mid.z, beside, size, back, Math.max(side, beside * 1.25), ...round].map((v) =>
        v === null ? null : +v.toFixed(4),
      ),
    );
  }
}
if (
  Object.values(people)
    .flat(2)
    .some((v) => v === null || !Number.isFinite(v))
)
  throw new Error("a strap has no place to lie");
writeFileSync(`${to}/folk/${NAME}.json`, JSON.stringify({ bone, people }));
console.log(NAME, Object.keys(people).length, "people, bone", bone);
