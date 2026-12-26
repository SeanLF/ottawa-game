import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { io } from "../people/source.mjs";
import { olden, rowOf } from "../people/clothes.ts";
import rides from "../player/rides.json" with { type: "json" };
import { headOf, type Heads } from "./heads.ts";
import { inksOf, type Table } from "./inks.ts";
import { collared, hollow, masked, merged, type Person, tucked, UP, WIDE } from "./join.ts";
import rows from "./parts.json" with { type: "json" };
import names from "./names.json" with { type: "json" };
import { bodied, choices, isWhole, keyOf, pure, ready, recipe, type Recipe, settled, surprise, tailor } from "./recipe.ts";

const FOLK = process.env.FOLK ?? new URL("../../../../grow/page/models/folk", import.meta.url).pathname, here = existsSync(`${FOLK}/${rows.files}.json`), json = <T>(name: string): T => JSON.parse(readFileSync(`${FOLK}/${name}`, "utf8")) as T, kept = new Map<string, Promise<Person>>();
const load = (id: string): Promise<Person> => {
  const read = async (): Promise<Person> => Object.fromEntries((await io.read(`${FOLK}/${rows.files}-${id}.glb`)).getRoot().listNodes().map((node) => {
    const p = node.getMesh()?.listPrimitives()[0], get = (name: string, size: number, by = 1): Float32Array => { const a = p?.getAttribute(name), e: number[] = [], out = new Float32Array((a?.getCount() ?? 0) * size); for (let k = 0; k < out.length / size; k += 1) { a?.getElement(k, e); for (let q = 0; q < size; q += 1) out[k * size + q] = e[q] * by; } return out; };
    return [node.getName(), node.getName() === "map" ? { at: get("POSITION", 3, rows.metres), way: get("NORMAL", 3) } : { at: get("POSITION", 3, rows.metres), up: get("NORMAL", 3), uv: get("TEXCOORD_0", 2), joints: get("JOINTS_0", 4), shares: get("WEIGHTS_0", 4), to: get("TEXCOORD_1", 2), index: p?.getIndices()?.getArray() ?? [] }];
  })) as unknown as Person;
  const one = kept.get(id) ?? read();
  kept.set(id, one);
  return one;
};
let seed = 7;
const luck = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, many = Array.from({ length: 400 }, () => surprise(luck)), bodies = ["woman", "man"] as const, { says } = names;

test("a recipe is kept as it is, and what no longer fits gives way to something that does", () => {
  for (const r of many) assert.deepEqual(recipe.parse(JSON.parse(JSON.stringify(r))), r);
  const odd = recipe.parse({ ...ready("Male_Adult_08"), face: "Female_Adult_08", hair: "nobody", skin: "plaid", eyes: 7, top: "Male_Adult_03", trousers: "Male_Adult_08" });
  assert.deepEqual([odd.face, odd.hair, odd.skin, odd.eyes, odd.trousers], ["Male_Adult_08", "Male_Adult_08", "own", "own", "Male_Adult_03"]);
});
test("everything on offer can be worn: it suits the body, and somebody has a winter coat and clothes of the 1890s for it", () => {
  for (const r of many) {
    assert.equal(keyOf(settled(r)), keyOf(r));
    assert.ok(!isWhole(r.top) || r.trousers === r.top);
  }
  for (const body of bodies) for (const top of choices.tops[body]) { const donor = tailor(settled({ ...ready(choices.faces[body][0]), top, skin: "3" })); assert.ok(rowOf(donor).cut && olden(donor, rowOf(donor), 0.5), `${top} ${donor}`); assert.equal(donor.startsWith("F"), body === "woman"); }
});
test("whatever can be chosen has a name to be read aloud", () => {
  for (const kind of ["hairs", "tops", "trousers"] as const) assert.deepEqual(Object.keys(says[kind]).sort(), bodies.flatMap((b) => choices[kind][b]).sort(), kind);
  for (const kind of ["colours", "hairColours", "eyes"] as const) assert.deepEqual(Object.keys(says[kind]).filter((k) => k !== "own"), Object.keys(rows[kind]), kind);
  assert.deepEqual(Object.keys(says.beards), ["own", ...rows.beards]);
});
test("the other body keeps skin, colours and glasses, and has on again what it had before", () => {
  for (const r of many) {
    const other = bodied(r, r.body === "man" ? "woman" : "man"), back = bodied(other, r.body, r);
    assert.deepEqual([other.skin, other.hairColour, other.glasses, other.topColour], [r.skin, r.hairColour, r.glasses, r.topColour]);
    assert.deepEqual(settled(other), other);
    assert.deepEqual(back, r);
  }
});
test("only somebody as he is in the library is drawn from the library", () => {
  assert.equal(pure(ready("Female_Adult_12")), "Female_Adult_12");
  for (const more of [{ skin: "4" }, { hair: "Female_Adult_08" }, { glasses: true }, { topColour: "green" }] satisfies Partial<Recipe>[]) assert.equal(pure({ ...ready("Female_Adult_12"), ...more }), null);
  assert.equal(pure(ready("Male_Adult_18")), null);
});
test("every ride can be drawn: also a horse has a head to go by, though it is nobody of the wardrobe", { skip: !existsSync(`${FOLK}/coat-3.json`) }, () => {
  const heads: Heads = { middles: json("coat-3.json"), rounds: json<{ people: Heads["rounds"] }>("seats.json").people };
  for (const id of [...Object.keys(rides), "horse", "cart-horse", "sled-dog"]) { const { known, skull, size } = headOf(id, heads); assert.ok([...skull, ...size].every(Number.isFinite) && rowOf(known), id); }
  for (const id of rows.tops.woman.concat(rows.tops.man)) { const one = headOf(tailor({ ...ready(id), skin: "3" }), heads); assert.equal(one.known, tailor({ ...ready(id), skin: "3" })); }
});
test("face and hands have one skin, whatever they come from, and the neck meets the head in it", { skip: !here }, () => {
  const table = json<Table>(`${rows.files}.json`);
  for (const r of many) {
    const { skin, cheeks, palms, meets } = inksOf(r, table), shown = (was: readonly number[]): number[] => was.map((v, k) => skin[k] * (v / was[k]) ** 0.92);
    for (const was of [...cheeks, ...palms]) { assert.ok(was.every((v) => v > 0.003), keyOf(r)); assert.deepEqual(shown(was), [...skin]); }
    assert.ok(meets.length === rows.columns && meets.flat().every((v) => v >= 0.5 && v <= 2), keyOf(r));
  }
});
/** Where hair hangs over the nape in the picture that it comes from, it stands off the neck. */
test("every head sits on every neck without a gap", { skip: !here }, async () => {
  for (const body of bodies) for (const hair of choices.hairs[body]) {
    const head = await load(hair), all = merged([...masked(head, head), ...(head.nape ? [head.nape] : [])]), skin = new MeshBVH(new BufferGeometry().setAttribute("position", new BufferAttribute(all.at, 3)).setIndex(new BufferAttribute(all.index, 1))), p = new Vector3();
    for (const top of choices.tops[body]) { const neck = collared(await load(top), head); for (let k = 0; k < neck.at.length / 3; k += 1) if ((neck.to?.[k * 2] ?? 1) < 0.004) { const far = skin.closestPointToPoint(p.fromArray(neck.at, k * 3))?.distance ?? 1; assert.ok(far < (rows.hangs.includes(hair) || rows.hangs.includes(top) ? 0.012 : 0.004), `${hair} on ${top}: ${(far * 1000).toFixed(1)} mm`); } }
  }
});
/** Two corners may: an open jacket has no inner side where it is open. */
test("no trousers come through another's top above its hem", { skip: !here }, async () => {
  for (const body of bodies) for (const top of choices.tops[body].filter((id) => !isWhole(id))) {
    const over = (await load(top)).top, through: string[] = [], { low, high, hem, room } = hollow(over);
    for (const id of choices.trousers[body]) {
      if (id === top) continue;
      let out = 0;
      const own = tucked(over, (await load(id)).trousers), used = new Set(Array.from(own.index));
      for (const k of used) {
        const x = own.at[k * 3], y = own.at[k * 3 + 1], z = own.at[k * 3 + 2] - 0.015, cell = Math.floor((Math.atan2(x, z) + Math.PI) / Math.PI / 2 * 40) % 40, row = Math.floor((y - low) / 0.015), r = Math.hypot(x, z);
        if (Math.abs(x) >= WIDE || y < hem[cell] + 0.02 || y > hem[cell] + UP || row < 0 || row >= high) continue;
        if (r > Math.max(0.021, room[row * 40 + cell]) + 0.002) out += 1;
      }
      if (out > 2) through.push(`${id} ${out}`);
    }
    assert.deepEqual(through, [], top);
  }
});
