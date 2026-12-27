// @ts-nocheck
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import sharp from "sharp";
import { writer } from "../../tools/models/glb.ts";
import { bleed } from "../green/pixels.ts";
import attire from "../people/attire.json" with { type: "json" };
import { lighter } from "../people/coats.ts";
import { io } from "../people/source.ts";
import { joined, wrapped } from "./join.ts";
import rows from "./parts.json" with { type: "json" };
import { coverOf, fileOf, ready, settled, shodAs, tailor } from "./recipe.ts";

/** Bodies and sheets for the passers-by of people/attire.json, out of what the maker puts on him. The sheet is what the maker paints, taken on the shooting page: `shoot.sheet(who)`, saved as <model>.png. Run: node src/you/bake-attire.ts <ktx> <folder of the models> <folder with the sheets> <new folder> */
const [ktx, folk, sheets, to] = process.argv.slice(2),
  WIDE = 2048,
  TALL = 1024,
  NEAR = 6500,
  FAR = 1500,
  write = writer(io, true),
  json = (f) => JSON.parse(readFileSync(`${folk}/${f}.json`, "utf8")),
  known = json(rows.table),
  middles = json("coat-3"),
  { people } = json("seats");
const numbers = (p, name, size, by = 1) => {
  const a = p.getAttribute(name),
    out = new Float32Array(p.getAttribute("POSITION").getCount() * size),
    e = [];
  if (a)
    for (let k = 0; k < out.length / size; k += 1) {
      a.getElement(k, e);
      for (let q = 0; q < size; q += 1) out[k * size + q] = e[q] * by;
    }
  return out;
};
const shape = (p, by = 1) => ({
  at: numbers(p, "POSITION", 3, by),
  up: numbers(p, "NORMAL", 3),
  uv: numbers(p, "TEXCOORD_0", 2),
  joints: numbers(p, "JOINTS_0", 4),
  shares: numbers(p, "WEIGHTS_0", 4),
  index: p.getIndices()?.getArray() ?? [],
});
/** One object for each: whoever wears a whole dress has the same one for top and trousers, and join.ts looks at that. */
const people1 = new Map(),
  person = (id) => people1.get(id) ?? people1.set(id, opened(id)).get(id);
const opened = async (id) =>
  Object.fromEntries(
    (await io.read(`${folk}/${fileOf(id)}`))
      .getRoot()
      .listNodes()
      .map((node) => {
        const p = node.getMesh().listPrimitives()[0];
        return [
          node.getName(),
          node.getName() === "map"
            ? { at: numbers(p, "POSITION", 3, rows.metres), way: numbers(p, "NORMAL", 3) }
            : { ...shape(p, rows.metres), to: numbers(p, "TEXCOORD_1", 2) },
        ];
      }),
  );
/** The coat of somebody in the library, its spots where the file puts them. */
const coat = async (id) => {
  const node = (await io.read(`${folk}/${id}-coat-3-near.glb`))
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    p = node.getMesh().listPrimitives()[0],
    m = shape(p),
    [t, s] = [node.getWorldTranslation(), node.getWorldScale()];
  return {
    ...m,
    at: m.at.map((v, k) => v * s[k % 3] + t[k % 3]),
    garb: numbers(p, "_GARB", 1),
    puff: numbers(p, "_PUFF", 1),
  };
};
const saved = async (name, m) => {
  const garb = Int8Array.from(m.garb),
    extra = {
      TEXCOORD_0: ["VEC2", 2, Float32Array, m.uv, false],
      JOINTS_0: ["VEC4", 4, Uint8Array, m.joints, false],
      WEIGHTS_0: ["VEC4", 4, Float32Array, m.shares, false],
      _GARB: ["SCALAR", 1, Int8Array, garb, false],
      _PUFF: ["SCALAR", 1, Uint8Array, m.puff.map((v) => Math.round(v * 255)), true],
    };
  for (const [level, goal, error, loose] of [
    ["near", NEAR, 0.01, false],
    ["far", FAR, 0.2, true],
  ]) {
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
  const r = settled({ ...ready(who.face), ...who }),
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
