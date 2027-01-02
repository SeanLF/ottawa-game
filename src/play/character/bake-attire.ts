import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import type { Primitive } from "@gltf-transform/core";
import sharp from "sharp";
import { type Extra, writer } from "../../../tools/models/glb.ts";
import attire from "../../life/people/attire.json" with { type: "json" };
import { lighter } from "../../life/people/coats.ts";
import { io } from "../../life/people/gltf-source.ts";
import { bleed } from "../../place/nature/plants/alpha-pixels.ts";
import { asked, coverOf, fileOf, ready, settled, shodAs, tailor } from "./appearance-recipe.ts";
import { type Joined, joined, type Person, type Shape, type Skull, wrapped } from "./mesh-joining.ts";
import rows from "./parts.json" with { type: "json" };

const [ktx, folk, sheets, to] = process.argv.slice(2),
  WIDE = 2048,
  TALL = 1024,
  NEAR = 6500,
  FAR = 1500,
  write = writer(io, true),
  json = <T>(f: string): T => JSON.parse(readFileSync(`${folk}/${f}.json`, "utf8")),
  known = json<Record<string, { skull: Skull }>>(rows.table),
  middles = json<Record<string, { skull: number[] }>>("coat-3"),
  { people } = json<{ people: Record<string, { skull: Skull }> }>("seats");
const numbers = (p: Primitive, name: string, size: number, by = 1): Float32Array => {
  const a = p.getAttribute(name),
    out = new Float32Array(p.getAttribute("POSITION")!.getCount() * size),
    e: number[] = [];
  if (a)
    for (let k = 0; k < out.length / size; k += 1) {
      a.getElement(k, e);
      for (let q = 0; q < size; q += 1) out[k * size + q] = e[q] * by;
    }
  return out;
};
const shape = (p: Primitive, by = 1): Shape => ({
  at: numbers(p, "POSITION", 3, by),
  up: numbers(p, "NORMAL", 3),
  uv: numbers(p, "TEXCOORD_0", 2),
  joints: numbers(p, "JOINTS_0", 4),
  shares: numbers(p, "WEIGHTS_0", 4),
  index: p.getIndices()?.getArray() ?? [],
});
const people1 = new Map<string, Promise<Person>>();
const person = (id: string): Promise<Person> => {
  let made = people1.get(id);
  if (!made) {
    made = opened(id);
    people1.set(id, made);
  }
  return made;
};
const opened = async (id: string): Promise<Person> =>
  Object.fromEntries(
    (await io.read(`${folk}/${fileOf(id)}`))
      .getRoot()
      .listNodes()
      .map((node) => {
        const p = node.getMesh()!.listPrimitives()[0];
        return [
          node.getName(),
          node.getName() === "map"
            ? { at: numbers(p, "POSITION", 3, rows.metres), way: numbers(p, "NORMAL", 3) }
            : { ...shape(p, rows.metres), to: numbers(p, "TEXCOORD_1", 2) },
        ];
      }),
  ) as Person;
const coat = async (id: string) => {
  const node = (await io.read(`${folk}/${id}-coat-3-near.glb`))
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh())!,
    p = node.getMesh()!.listPrimitives()[0],
    m = shape(p),
    [t, s] = [node.getWorldTranslation(), node.getWorldScale()];
  return {
    ...m,
    at: m.at.map((v, k) => v * s[k % 3] + t[k % 3]),
    garb: numbers(p, "_GARB", 1),
    puff: numbers(p, "_PUFF", 1),
  };
};
const saved = async (name: string, m: Joined): Promise<void> => {
  const garb = Int8Array.from(m.garb),
    extra: Extra = {
      TEXCOORD_0: ["VEC2", 2, Float32Array, m.uv, false],
      JOINTS_0: ["VEC4", 4, Uint8Array, m.joints, false],
      WEIGHTS_0: ["VEC4", 4, Float32Array, m.shares, false],
      _GARB: ["SCALAR", 1, Int8Array, garb, false],
      _PUFF: ["SCALAR", 1, Uint8Array, m.puff.map((v) => Math.round(v * 255)), true],
    };
  const levels: [string, number, number, boolean][] = [
    ["near", NEAR, 0.01, false],
    ["far", FAR, 0.2, true],
  ];
  for (const [level, goal, error, loose] of levels) {
    const file = `${to}/${name}-${level}.glb`;
    if (existsSync(file)) throw new Error(`${file} is there already and the page may read it: choose a new name`);
    console.log(
      name,
      level,
      await write(file, m.at, m.up, extra, [
        ...lighter({ at: m.at, up: m.up, index: m.index, total: m.at.length / 3, garb, uv: m.uv }, goal, error, loose),
      ]),
      "triangles",
      statSync(file).size,
      "bytes",
    );
  }
};
for (const { body, model, who } of attire.people) {
  const r = settled(asked.parse({ ...ready(who.face), ...who })),
    covered = coverOf(r.hair),
    donor = tailor(r),
    [face, hair, top, trousers] = await Promise.all([r.face, r.hair, r.top, r.trousers].map(person)),
    parts = { face, hair, top, trousers };
  await saved(`${body}-${model}`, joined(parts, [], covered));
  await saved(
    `${body}-${model}-coat`,
    wrapped(
      parts,
      {
        shape: await coat(donor),
        old: false,
        was: { at: middles[donor].skull, size: people[donor].skull.size },
        now: known[r.hair].skull,
        rim: (z) => 0.02 - 0.92 * (0.5 - z / 2),
        covered,
        boots: shodAs(r.trousers) === r.trousers ? undefined : await coat(shodAs(r.trousers)),
      },
      [],
      r.body === "woman",
    ),
  );
  const { data } = await sharp(`${sheets}/${model}.png`)
      .ensureAlpha()
      .resize(WIDE, TALL, { fit: "fill" })
      .raw()
      .toBuffer({ resolveWithObject: true }),
    flat = `${to}/${model}-flat.png`,
    out = `${to}/${body}-${model}.ktx2`;
  bleed(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length));
  await sharp(data, { raw: { width: WIDE, height: TALL, channels: 4 } })
    .png()
    .toFile(flat);
  execFileSync(ktx, [
    "create",
    "--format",
    "R8G8B8A8_SRGB",
    "--assign-tf",
    "srgb",
    "--assign-primaries",
    "bt709",
    "--generate-mipmap",
    "--encode",
    "basis-lz",
    "--clevel",
    "5",
    "--qlevel",
    "192",
    flat,
    out,
  ]);
  rmSync(flat);
  console.log(out, statSync(out).size, "bytes");
}
