// @ts-nocheck
import { mkdirSync, readFileSync } from "node:fs";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { bodyOf, keptOf } from "../../people/body.ts";
import heads from "../../people/heads.json" with { type: "json" };
import { BODIES } from "./look.ts";
import { BACK, cap, cape, foam, HEAD, headOf, sizeOf, tent } from "./shapes.ts";

/** Cuts the plain figures of a great crowd from our people: each in six poses at once and with five numbers of triangles, with a flag in the hand, a cap, a foam hat and a flag over the shoulders that the page shows or not, and their pictures on one sheet; the finest takes the sheet of its own person. node src/events/mass/figures.ts <models/folk> <folder with the lesson feasts-1> <out folder> */
const [folk, lessons, out] = process.argv.slice(2),
  NAME = "figures-2",
  WIDE = 768,
  TALL = 512,
  ACROSS = 2,
  LEVELS = [1600, 360, 160, 64, 22],
  FINE = 3,
  STAND = 40,
  CLEAR = 200;
const json = (file) => JSON.parse(readFileSync(file, "utf8")),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const list = [...json(`${folk}/index.json`), ...json(`${folk}/young.json`)],
  strides = json(`${folk}/strides-4.json`),
  coats = json(`${folk}/coat-3.json`),
  sortOf = (id) => id.replace(/_\d+$/, "");
const full = (h) => {
  const s = h & 0x8000 ? -1 : 1,
    e = (h >> 10) & 31,
    m = h & 1023;
  return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024);
};
const table = (file) => {
  const b = readFileSync(file);
  return Float32Array.from(new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), full);
};
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  shown = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
  smooth = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
/** The same paler skin that the page gives our people, see PALE in src/people/clothes.ts. */
const paler = ([r, g, b]) => {
  const wide = r - b,
    hue = (g - b) / Math.max(wide, 1e-4),
    much =
      heads.paler *
      smooth(0.02, 0.14, hue) *
      (1 - smooth(0.45, 0.7, hue)) *
      smooth(0.25, 0.5, wide / Math.max(r, 0.001)),
    to = [r, g * 2 ** (much * 0.35), b * 2 ** much],
    light = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722,
    k = light([r, g, b]) / Math.max(light(to), 1e-4);
  return to.map((v) => v * k);
};
const sheetOf = async (id) => {
  const { data } = await sharp(`${folk}/${id}.webp`)
    .ensureAlpha()
    .resize(WIDE, TALL)
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let o = 0; o < data.length; o += 4) {
    const c = paler([0, 1, 2].map((q) => linear(data[o + q] / 255)));
    for (let q = 0; q < 3; q += 1) data[o + q] = Math.round(shown(Math.min(1, c[q])) * 255);
  }
  /** Where the picture is clear, the nearest colour goes on: a figure without holes is drawn twice as fast. */
  const queue = [];
  for (let k = 0; k < data.length / 4; k += 1) if (data[k * 4 + 3] >= CLEAR) queue.push(k);
  for (let q = 0; q < queue.length; q += 1) {
    const k = queue[q],
      x = k % WIDE,
      y = (k - x) / WIDE;
    for (const [a, b] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      const to = b * WIDE + a;
      if (a < 0 || b < 0 || a >= WIDE || b >= TALL || data[to * 4 + 3] >= CLEAR) continue;
      data.copy(data, to * 4, k * 4, k * 4 + 3);
      data[to * 4 + 3] = 255;
      queue.push(to);
    }
  }
  for (let k = 3; k < data.length; k += 4) data[k] = 255;
  return data;
};
const bodies = new Document(),
  scene = bodies.createScene(),
  buffer = bodies.createBuffer(),
  sheets = [];
const cut = (id, place) =>
  (async () => {
    const kind = list.find((k) => k.id === id),
      sort = sortOf(id),
      first = list.find((k) => sortOf(k.id) === sort).id,
      body = bodyOf(id),
      names = keptOf(body.names),
      bones = kind.bones;
    if (names.length !== bones) throw new Error(`${id} has ${bones} bones and ${names.length} names`);
    if (names[HEAD] !== "head" || names[BACK] !== "spine_05") throw new Error(`${id} has other joints`);
    const base = table(`${folk}/${first}.bones`),
      feast = table(`${lessons}/feasts-1-${sort}.pose`),
      cheers = table(`${folk}/cheers-1-${sort}.pose`),
      waves = json(`${lessons}/feasts-1.json`)[sort].waves[0],
      row = (t, k) => t.subarray(k * bones * 12, (k + 1) * bones * 12);
    const at = (pose, bone, [x, y, z]) => {
      const m = pose.subarray(bone * 12, bone * 12 + 12);
      return [0, 1, 2].map((r) => m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3]);
    };
    const palms = strides.palms[id],
      gap = (k) =>
        Math.hypot(
          ...[0, 1, 2].map(
            (q) =>
              at(row(cheers, k), palms[0][0], palms[0].slice(1))[q] -
              at(row(cheers, k), palms[1][0], palms[1].slice(1))[q],
          ),
        ),
      meets = Array.from({ length: 20 }, (_, k) => k).sort((a, b) => gap(a) - gap(b))[0];
    const one = row(feast, waves + 3),
      both = Float32Array.from(one),
      pair = (n) => names.indexOf(n.replace(/_l$/, "_r"));
    names.forEach((n, k) => {
      if (!/^(clavicle|upperarm|lowerarm|hand).*_l$/.test(n)) return;
      const from = one.subarray(pair(n) * 12, pair(n) * 12 + 12);
      for (let q = 0; q < 12; q += 1) both[k * 12 + q] = from[q] * ((q % 4 === 0) !== q < 4 ? -1 : 1);
    });
    const poses = [
      row(base, kind.acts.stand[0] + STAND),
      one,
      row(feast, waves + 10),
      row(cheers, meets),
      both,
      row(base, kind.acts.phone[0] + STAND),
    ];
    for (const [model, levels] of [
      ["near", [0]],
      ["far", [1, 2, 3, 4]],
    ]) {
      const doc = await io.read(`${folk}/${id}-${model}.glb`),
        node = doc
          .getRoot()
          .listNodes()
          .find((n) => n.getMesh()),
        prim = node.getMesh().listPrimitives()[0],
        count = prim.getAttribute("POSITION").getCount(),
        world = node.getWorldMatrix();
      const read = (name, size) => {
        const a = prim.getAttribute(name),
          v = new Float32Array(count * size),
          e = [];
        for (let k = 0; k < count; k += 1) {
          a.getElement(k, e);
          for (let q = 0; q < size; q += 1) v[k * size + q] = e[q];
        }
        return v;
      };
      const moved = (v, w) => {
        for (let k = 0; k < count; k += 1) {
          const [x, y, z] = v.subarray(k * 3, k * 3 + 3);
          for (let r = 0; r < 3; r += 1)
            v[k * 3 + r] = world[r] * x + world[4 + r] * y + world[8 + r] * z + world[12 + r] * w;
        }
        return v;
      };
      const p = moved(read("POSITION", 3), 1),
        n = moved(read("NORMAL", 3), 0),
        uv = read("TEXCOORD_0", 2),
        joints = read("JOINTS_0", 4),
        shares = read("WEIGHTS_0", 4),
        index = Uint32Array.from(prim.getIndices().getArray()),
        sheet = sheets[place];
      const posed = poses.map((pose) => {
        const to = new Float32Array(count * 3);
        for (let k = 0; k < count; k += 1) {
          const all = shares[k * 4] + shares[k * 4 + 1] + shares[k * 4 + 2];
          for (let j = 0; j < 3; j += 1) {
            const share = shares[k * 4 + j] / all;
            if (share)
              at(pose, joints[k * 4 + j], p.subarray(k * 3, k * 3 + 3)).forEach((v, q) => {
                to[k * 3 + q] += v * share;
              });
          }
        }
        return to;
      });
      const neck = strides.necks[id][1],
        skull = coats[id].skull,
        tall = coats[id]?.skull[1] ?? kind.tall * 0.9,
        head = names.indexOf("head");
      const dyes = new Uint8Array(count * 4),
        near = 7;
      for (let k = 0; k < count; k += 1) {
        const u = Math.round((uv[k * 2] % 1) * (WIDE - 1)),
          v = Math.round((uv[k * 2 + 1] % 1) * (TALL - 1)),
          sum = [0, 0, 0];
        let many = 0;
        for (let a = -near; a <= near; a += 1)
          for (let b = -near; b <= near; b += 1) {
            const x = u + a,
              y = v + b,
              o = (y * WIDE + x) * 4;
            if (x < 0 || y < 0 || x >= WIDE || y >= TALL) continue;
            many += 1;
            for (let q = 0; q < 3; q += 1) sum[q] += linear(sheet[o + q] / 255);
          }
        for (let q = 0; q < 3; q += 1) dyes[k * 4 + q] = Math.round(shown(sum[q] / Math.max(1, many)) * 255);
        let own = 0;
        for (let j = 0; j < 3; j += 1) if (joints[k * 4 + j] === head) own += shares[k * 4 + j];
        dyes[k * 4 + 3] = Math.round(Math.max(0, Math.min(0.5, (posed[0][k * 3 + 1] - neck) * own)) * 510);
      }
      const welded = MeshoptSimplifier.generatePositionRemap(p, 3),
        looks = new Float32Array(count * 5);
      for (let k = 0; k < count; k += 1)
        looks.set([n[k * 3], n[k * 3 + 1], n[k * 3 + 2], uv[k * 2], uv[k * 2 + 1]], k * 5);
      const flat = index
        .map((k) => welded[k])
        .filter((_, k, all) => {
          const o = k - (k % 3);
          return all[o] !== all[o + 1] && all[o + 1] !== all[o + 2] && all[o] !== all[o + 2];
        });
      const shapes = levels.map((level) => {
        const many = LEVELS[level],
          fine = level < FINE,
          from = fine ? index : flat;
        return MeshoptSimplifier.simplifyWithAttributes(
          from,
          p,
          3,
          looks,
          5,
          fine ? [0.3, 0.3, 0.3, 1.2, 1.2] : [0.05, 0.05, 0.05, 0, 0],
          null,
          many * 3,
          1e3,
          ["Permissive", "ErrorAbsolute", ...(fine ? [] : ["Prune"])],
        )[0];
      });
      shapes.forEach((shape, nth) => {
        const level = levels[nth],
          packs = level > 0;
        const used = [...new Set(shape)],
          to = new Map(used.map((k, i) => [k, i])),
          faces = Array.from(shape, (k) => to.get(k)),
          all = { at: poses.map(() => []), normal: [], uv: [], rest: [], dye: [] };
        for (const k of used) {
          posed.forEach((v, i) => all.at[i].push(...v.subarray(k * 3, k * 3 + 3)));
          all.normal.push(n[k * 3], n[k * 3 + 1], n[k * 3 + 2], 0);
          all.uv.push(uv[k * 2], uv[k * 2 + 1]);
          all.rest.push(p[k * 3], (p[k * 3 + 1] / tall) * 1.65);
          all.dye.push(...dyes.subarray(k * 4, k * 4 + 4));
        }
        /** The small flag: a stick from the palm upwards and a cloth on it, in every pose where the hand is. */
        const [LONG, HIGH, STICK] = level < FINE ? [0.3, 0.15, 0.42] : [0.36, 0.2, 0.4],
          cloth = level === 0 ? 5 : level === 1 ? 3 : 1,
          hung = [],
          push = (dx, dy, part, u, v) => {
            poses.forEach((pose, i) => {
              const [x, y, z] = at(pose, palms[1][0], palms[1].slice(1));
              all.at[i].push(x - dx, y + dy, z + 0.03);
            });
            all.normal.push(0, 0.4, 0.9, part);
            all.uv.push(0, 0);
            all.rest.push(u, v);
            all.dye.push(255, 255, 255, 0);
            return all.dye.length / 4 - 1;
          };
        for (let k = 0; k <= cloth; k += 1)
          hung.push(
            push((k / cloth) * LONG, STICK - HIGH, 2, k / cloth, 0),
            push((k / cloth) * LONG, STICK, 2, k / cloth, 1),
          );
        for (let k = 0; k < cloth; k += 1) {
          const o = hung[k * 2];
          faces.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        }
        if (level < FINE) {
          const a = push(-0.006, -0.05, 1, 0, 0),
            b = push(0.006, -0.05, 1, 0, 0),
            c = push(0, STICK + 0.02, 1, 0, 0);
          faces.push(a, b, c);
        }
        const wears = ({ at: spots, up, rest, index: own }, part, bone, from, size, high) => {
          const first = all.dye.length / 4;
          spots.forEach((s, k) => {
            const spot = s.map((v, q) => from[q] + v * size);
            poses.forEach((pose, i) => {
              all.at[i].push(...at(pose, bone, spot));
            });
            all.normal.push(...up[k], part);
            all.uv.push(0, 0);
            all.rest.push(...rest[k]);
            all.dye.push(255, 255, 255, Math.round(Math.max(0, Math.min(0.5, high ? spot[1] - neck : 0)) * 510));
          });
          faces.push(...own.map((k) => first + k));
        };
        const [round, rows] = [
          [12, 5],
          [7, 3],
          [5, 2],
          [4, 1],
          [3, 1],
        ][level];
        wears(level < FINE ? cap(round) : tent(round), 3, HEAD, skull, headOf(skull[1]), true);
        if (level < FINE) wears(foam(Math.max(5, round - 2)), 4, HEAD, skull, headOf(skull[1]), true);
        wears(cape(level < 2 ? 4 : level < 3 ? 2 : 1, rows), 5, BACK, [0, neck, 0], sizeOf(neck), false);
        const accessor = (type, array) => bodies.createAccessor().setType(type).setArray(array).setBuffer(buffer),
          mm = (v) => Int16Array.from(v, (q) => Math.round(q * 1000)),
          made = bodies
            .createPrimitive()
            .setIndices(accessor("SCALAR", Uint16Array.from(faces)))
            .setAttribute("POSITION", accessor("VEC3", Float32Array.from(all.at[0])));
        ["_ONE", "_TWO", "_CLAPS", "_BOTH", "_FILMS"].forEach((name, i) =>
          made.setAttribute(name, accessor("VEC3", mm(all.at[i + 1]))),
        );
        made
          .setAttribute(
            "_FLAT",
            accessor(
              "VEC4",
              Int8Array.from(all.normal, (v, k) => (k % 4 === 3 ? v : Math.round(v * 127))),
            ),
          )
          .setAttribute(
            "_SPOT",
            accessor(
              "VEC2",
              Float32Array.from(all.uv, (v, k) =>
                !packs
                  ? v
                  : k % 2
                    ? ((v % 1) + Math.floor(place / ACROSS)) / Math.ceil(BODIES.length / ACROSS)
                    : ((v % 1) + (place % ACROSS)) / ACROSS,
              ),
            ),
          )
          .setAttribute("_REST", accessor("VEC2", Float32Array.from(all.rest)))
          .setAttribute("_DYE", accessor("VEC4", Uint8Array.from(all.dye)).setNormalized(true));
        scene.addChild(
          bodies.createNode(`${place}-${level}`).setMesh(bodies.createMesh(`${place}-${level}`).addPrimitive(made)),
        );
        console.log(id, level, faces.length / 3, "triangles", all.dye.length / 4, "corners");
      });
    }
  })();
mkdirSync(out, { recursive: true });
for (const [k, id] of BODIES.entries()) {
  sheets.push(await sheetOf(id));
  await cut(id, k);
}
await io.write(`${out}/${NAME}.glb`, bodies);
await sharp({
  create: {
    width: WIDE * ACROSS,
    height: TALL * Math.ceil(BODIES.length / ACROSS),
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(
    sheets.map((input, k) => ({
      input,
      raw: { width: WIDE, height: TALL, channels: 4 },
      left: (k % ACROSS) * WIDE,
      top: Math.floor(k / ACROSS) * TALL,
    })),
  )
  .webp({ quality: 84, exact: true })
  .toFile(`${out}/${NAME}.webp`);
