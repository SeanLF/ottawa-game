import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { io } from "../people/source.mjs";
import { olden, rowOf, WORN } from "../people/clothes.ts";
import rides from "../player/rides.json" with { type: "json" };
import { COSTUMES } from "./costumes.ts";
import { headOf, type Heads } from "./heads.ts";
import { inksOf, type Table } from "./inks.ts";
import { collared, draped, hollow, masked, merged, type Person, type Shape, tucked, UP, WIDE } from "./join.ts";
import rows from "./parts.json" with { type: "json" };
import names from "./names.json" with { type: "json" };
import {
  armsIn,
  beneath,
  bodied,
  choices,
  coverOf,
  fileOf,
  haircuts,
  isWhole,
  keyOf,
  pure,
  ready,
  recipe,
  type Recipe,
  settled,
  surprise,
  tailor,
  worn,
} from "./recipe.ts";
import sewn from "./sewn.json" with { type: "json" };

const FOLK = process.env.FOLK ?? new URL("../../../../grow/page/models/folk", import.meta.url).pathname,
  here = existsSync(`${FOLK}/${rows.table}.json`),
  json = <T>(name: string): T => JSON.parse(readFileSync(`${FOLK}/${name}`, "utf8")) as T,
  kept = new Map<string, Promise<Person>>();
const load = (id: string): Promise<Person> => {
  const read = async (): Promise<Person> =>
    Object.fromEntries(
      (await io.read(`${FOLK}/${fileOf(id)}`))
        .getRoot()
        .listNodes()
        .map((node) => {
          const p = node.getMesh()?.listPrimitives()[0],
            get = (name: string, size: number, by = 1): Float32Array => {
              const a = p?.getAttribute(name),
                e: number[] = [],
                out = new Float32Array((a?.getCount() ?? 0) * size);
              for (let k = 0; k < out.length / size; k += 1) {
                a?.getElement(k, e);
                for (let q = 0; q < size; q += 1) out[k * size + q] = e[q] * by;
              }
              return out;
            };
          return [
            node.getName(),
            node.getName() === "map"
              ? { at: get("POSITION", 3, rows.metres), way: get("NORMAL", 3) }
              : {
                  at: get("POSITION", 3, rows.metres),
                  up: get("NORMAL", 3),
                  uv: get("TEXCOORD_0", 2),
                  joints: get("JOINTS_0", 4),
                  shares: get("WEIGHTS_0", 4),
                  to: get("TEXCOORD_1", 2),
                  index: p?.getIndices()?.getArray() ?? [],
                },
          ];
        }),
    ) as unknown as Person;
  const one = kept.get(id) ?? read();
  kept.set(id, one);
  return one;
};
let seed = 7;
const luck = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  },
  many = Array.from({ length: 400 }, () => surprise(luck)),
  bodies = ["woman", "man"] as const,
  { says } = names;

test("a recipe is kept as it is, and what no longer fits gives way to something that does", () => {
  for (const r of many) assert.deepEqual(recipe.parse(JSON.parse(JSON.stringify(r))), r);
  const odd = recipe.parse({
    ...ready("Male_Adult_08"),
    face: "Female_Adult_08",
    hair: "nobody",
    skin: "plaid",
    eyes: 7,
    top: "Male_Adult_03",
    trousers: "Male_Adult_08",
  });
  assert.deepEqual(
    [odd.face, odd.hair, odd.skin, odd.eyes, odd.trousers],
    ["Male_Adult_08", "Male_Adult_08", "own", "own", "Male_Adult_03"],
  );
});
test("everything on offer can be worn: it suits the body, and somebody has a winter coat and clothes of the 1890s for it", () => {
  for (const r of many) {
    assert.equal(keyOf(settled(r)), keyOf(r));
    assert.ok(!isWhole(r.top) || r.trousers === r.top);
  }
  for (const body of bodies)
    for (const top of choices.tops[body]) {
      const donor = tailor(settled({ ...ready(choices.faces[body][0]), top, skin: "3" }));
      assert.ok(rowOf(donor).cut && olden(donor, rowOf(donor), 0.5), `${top} ${donor}`);
      assert.equal(donor.startsWith("F"), body === "woman");
    }
});
test("whatever can be chosen has a name to be read aloud", () => {
  for (const kind of ["hairs", "tops", "trousers"] as const)
    assert.deepEqual(Object.keys(says[kind]).sort(), bodies.flatMap((b) => choices[kind][b]).sort(), kind);
  for (const kind of ["colours", "hairColours", "eyes"] as const)
    assert.deepEqual(
      Object.keys(says[kind]).filter((k) => k !== "own"),
      Object.keys(rows[kind]),
      kind,
    );
  assert.deepEqual(Object.keys(says.beards), ["own", ...rows.beards]);
});
test("the other body keeps skin, colours and glasses, and has on again what it had before", () => {
  for (const r of many) {
    const other = bodied(r, r.body === "man" ? "woman" : "man"),
      back = bodied(other, r.body, r);
    assert.deepEqual(
      [other.skin, other.hairColour, other.glasses, other.topColour],
      [r.skin, r.hairColour, r.glasses, r.topColour],
    );
    assert.deepEqual(settled(other), other);
    assert.deepEqual(back, r);
  }
});
test("a scarf, a cap and a turban have a colour of their own, and leave no room for a hat", { skip: !here }, () => {
  const table = json<Table>(`${rows.table}.json`),
    scarf = settled({ ...ready("Female_Adult_08"), hair: "Female_Adult_06" }),
    cap = settled({ ...ready("Male_Adult_08"), hair: "Male_Adult_15" }),
    turban = settled({ ...cap, hair: "Male_Turban" });
  for (const who of [scarf, cap, turban]) {
    assert.equal(inksOf({ ...who, hairColour: "red" }, table).cloth, null);
    assert.deepEqual(
      inksOf({ ...who, wrapColour: "navy", hairColour: "red" }, table).cloth?.ink,
      inksOf({ ...who, topColour: "navy" }, table).top?.ink,
    );
    for (const costume of COSTUMES) {
      const bare = worn({ ...who, hair: ready(who.face).hair, costume }),
        own = worn({ ...who, costume });
      assert.equal(own?.hat, false);
      assert.equal((own?.wear[3] ?? 0) & WORN.hat, 0);
      assert.deepEqual(own?.wear.slice(0, 3), bare?.wear.slice(0, 3));
    }
  }
});
test("shirt and trousers of one cloth have one colour, and nobody gets them, a scarf or a cap by chance", () => {
  for (const id of rows.robes) {
    const own = settled({ ...ready(id), topColour: "navy" });
    assert.equal(own.trousersColour, "navy");
    assert.equal(
      settled({ ...own, top: choices.tops[own.body][0], trousers: choices.trousers[own.body][0] }).trousersColour,
      "navy",
    );
  }
  assert.ok(many.every((r) => coverOf(r.hair) === null && !rows.robes.includes(r.top)));
  for (const body of bodies) assert.ok(haircuts(body).length > 0 && haircuts(body).every((id) => coverOf(id) === null));
});
test("what is sewn here is worn from head to foot or wound round a head, and lies on somebody of the library", () => {
  for (const [id, { on }] of Object.entries(sewn.clothes)) {
    const body = id.startsWith("F") ? "woman" : "man";
    assert.ok(choices.faces[body].includes(on));
    if (coverOf(id)) assert.equal(beneath(id), on);
    else assert.ok(isWhole(id) && rows.robes.includes(id) && choices.tops[body].includes(id), id);
  }
});
test("what she wears stays under her scarf, on the back where that is one cloth, also a hood", {
  skip: !here,
}, async () => {
  const { loose } = await load("Female_Adult_06"),
    p = new Vector3(),
    way = new Vector3(0, 0, -1);
  const bare = (top: Shape, scarf: Shape): number => {
    const over = new MeshBVH(
      new BufferGeometry().setAttribute("position", new BufferAttribute(scarf.at, 3)).setIndex(Array.from(scarf.index)),
    );
    const seen = new Set<string>();
    for (let k = 0; k < top.at.length / 3; k += 1) {
      p.fromArray(top.at, k * 3);
      if (
        Math.abs(p.x) < 0.1 &&
        p.y > 1.34 &&
        p.y < 1.45 &&
        p.z < -0.05 &&
        !over.raycastFirst(new Ray(p, way), DoubleSide)
      )
        seen.add(`${Math.round(p.x * 100)} ${Math.round(p.y * 100)}`);
    }
    return seen.size;
  };
  assert.ok(bare((await load("Female_Adult_12")).top, loose) > 10);
  const left = Object.fromEntries(
    await Promise.all(
      choices.tops.woman
        .filter((k) => k !== "Female_Adult_06")
        .map(async (id) => {
          const { top } = await load(id);
          return [id, bare(top, draped(loose, [top]).shape)] as const;
        }),
    ),
  );
  assert.ok(
    Object.values(left).every((n) => n < 3),
    JSON.stringify(left),
  );
});
test("there are arms for every top of hers, with a gun in them", { skip: !here }, () => {
  for (const top of choices.tops.woman)
    for (const holds of ["short", "long"])
      assert.ok(existsSync(`${FOLK}/arms-6-${holds}-${armsIn(top)}.glb`), `${top} ${holds}`);
});
test("only somebody as he is in the library is drawn from the library", () => {
  assert.equal(pure(ready("Female_Adult_12")), "Female_Adult_12");
  for (const more of [
    { skin: "4" },
    { hair: "Female_Adult_08" },
    { glasses: true },
    { topColour: "green" },
  ] satisfies Partial<Recipe>[])
    assert.equal(pure({ ...ready("Female_Adult_12"), ...more }), null);
  assert.equal(pure(ready("Male_Adult_18")), null);
});
test("every ride can be drawn: also a horse has a head to go by, though it is nobody of the wardrobe", {
  skip: !existsSync(`${FOLK}/coat-3.json`),
}, () => {
  const heads: Heads = { middles: json("coat-3.json"), rounds: json<{ people: Heads["rounds"] }>("seats.json").people };
  for (const id of [...Object.keys(rides), "horse", "cart-horse", "sled-dog"]) {
    const { known, skull, size } = headOf(id, heads);
    assert.ok([...skull, ...size].every(Number.isFinite) && rowOf(known), id);
  }
  for (const id of rows.tops.woman.concat(rows.tops.man)) {
    const one = headOf(tailor({ ...ready(id), skin: "3" }), heads);
    assert.equal(one.known, tailor({ ...ready(id), skin: "3" }));
  }
});
test("face and hands have one skin, whatever they come from, and the neck meets the head in it", {
  skip: !here,
}, () => {
  const table = json<Table>(`${rows.table}.json`);
  for (const r of many) {
    const { skin, cheeks, palms, meets } = inksOf(r, table),
      shown = (was: readonly number[]): number[] => was.map((v, k) => skin[k] * (v / was[k]) ** 0.92);
    for (const was of [...cheeks, ...palms]) {
      assert.ok(
        was.every((v) => v > 0.003),
        keyOf(r),
      );
      assert.deepEqual(shown(was), [...skin]);
    }
    assert.ok(meets.length === rows.columns && meets.flat().every((v) => v >= 0.5 && v <= 2), keyOf(r));
  }
});
/** Where hair hangs over the nape in the picture that it comes from, it stands off the neck. Under a headscarf nobody sees it. */
test("every head sits on every neck without a gap", { skip: !here }, async () => {
  for (const body of bodies)
    for (const hair of choices.hairs[body].filter((id) => coverOf(id) !== "all")) {
      const head = await load(hair),
        all = merged([...masked(head, head), ...(head.nape ? [head.nape] : [])]),
        skin = new MeshBVH(
          new BufferGeometry()
            .setAttribute("position", new BufferAttribute(all.at, 3))
            .setIndex(new BufferAttribute(all.index, 1)),
        ),
        p = new Vector3();
      for (const top of choices.tops[body]) {
        const neck = collared(await load(top), head);
        for (let k = 0; k < neck.at.length / 3; k += 1)
          if ((neck.to?.[k * 2] ?? 1) < 0.004) {
            const far = skin.closestPointToPoint(p.fromArray(neck.at, k * 3))?.distance ?? 1;
            assert.ok(
              far < (rows.hangs.includes(hair) || rows.hangs.includes(top) ? 0.012 : 0.004),
              `${hair} on ${top}: ${(far * 1000).toFixed(1)} mm`,
            );
          }
      }
    }
});
/** Two corners may: an open jacket has no inner side where it is open. */
test("no trousers come through another's top above its hem", { skip: !here }, async () => {
  for (const body of bodies)
    for (const top of choices.tops[body].filter((id) => !isWhole(id))) {
      const over = (await load(top)).top,
        through: string[] = [],
        { low, high, hem, room } = hollow(over);
      for (const id of choices.trousers[body]) {
        if (id === top) continue;
        let out = 0;
        const own = tucked(over, (await load(id)).trousers),
          used = new Set(Array.from(own.index));
        for (const k of used) {
          const x = own.at[k * 3],
            y = own.at[k * 3 + 1],
            z = own.at[k * 3 + 2] - 0.015,
            cell = Math.floor(((Math.atan2(x, z) + Math.PI) / Math.PI / 2) * 40) % 40,
            row = Math.floor((y - low) / 0.015),
            r = Math.hypot(x, z);
          if (Math.abs(x) >= WIDE || y < hem[cell] + 0.02 || y > hem[cell] + UP || row < 0 || row >= high) continue;
          if (r > Math.max(0.021, room[row * 40 + cell]) + 0.002) out += 1;
        }
        if (out > 2) through.push(`${id} ${out}`);
      }
      assert.deepEqual(through, [], top);
    }
});
