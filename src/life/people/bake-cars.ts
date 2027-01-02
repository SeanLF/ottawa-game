import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import type { Root } from "@gltf-transform/core";
import { Vector3 } from "three";
import { type Extra, writer } from "../../../tools/models/glb.ts";
import { KIND } from "../traffic/lamp-roles.ts";
import { heap, io, linear, type Shell, shellOf } from "./gltf-source.ts";
import { islands, wheelAt, wheelsOf } from "./mesh-islands.ts";
import { looksOf, plainer } from "./mesh-simplify.ts";
import { holes, seen, smears, worst } from "./silhouette-check.ts";

interface Loaded {
  at: number[];
  up: number[];
  rgb: number[][];
  glass: boolean[];
  index: number[];
}
const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  LIMIT: Record<string, [number, number]> = { near: [0.04, 0.001], far: [0.12, 0.005], ink: [0.35, 0.01] };
const GOAL: Record<string, number> = { van: 3600, suv: 3000, truck: 3400 };
const CARS: Record<string, [string, boolean]> = {
  sedan: ["sedan", true],
  suv: ["suv", true],
  hatch: ["toyota-prius", true],
  van: ["mini-bus", true],
  truck: ["box-truck", true],
  taxi: ["sedan-taxi", false],
};
const palette = (root: Root) => {
  const image = root.listTextures()[0].getImage();
  if (!image) throw new Error("the atlas has no image");
  const h = createHash("md5").update(image).digest("hex").slice(0, 8),
    rgb = readFileSync(`${from}/atlas-${h}.rgb`),
    cell = (v: number) => Math.min(511, Math.max(0, Math.floor((v - Math.floor(v)) * 512)));
  return (u: number, v: number): number[] => {
    const k = (cell(v) * 512 + cell(u)) * 3;
    return [rgb[k], rgb[k + 1], rgb[k + 2]];
  };
};
const load = async (file: string): Promise<Loaded> => {
  const root = (await io.read(`${from}/${file}.glb`)).getRoot(),
    ink = palette(root),
    at: number[] = [],
    up: number[] = [],
    rgb: number[][] = [],
    glass: boolean[] = [],
    index: number[] = [],
    point: number[] = [];
  for (const node of root.listNodes())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const P = p.getAttribute("POSITION"),
        N = p.getAttribute("NORMAL"),
        U = p.getAttribute("TEXCOORD_0"),
        I = p.getIndices(),
        base = at.length / 3,
        clear = /glass/i.test(p.getMaterial()?.getName() ?? "");
      if (!P || !N || !U || !I) continue;
      for (let k = 0; k < P.getCount(); k += 1) {
        at.push(...P.getElement(k, point));
        up.push(...N.getElement(k, point));
        const [u, v] = U.getElement(k, point);
        rgb.push(clear ? [16, 22, 28] : ink(u, v));
        glass.push(clear);
      }
      for (let k = 0; k < I.getCount(); k += 1) index.push(base + I.getScalar(k));
    }
  return { at, up, rgb, glass, index };
};
const emblem = ({ low, high }: ReturnType<typeof islands>[number], nose: Vector3, tail: Vector3) =>
  Math.abs(low[0] + high[0]) < 0.04 &&
  high[0] - low[0] < 0.22 &&
  high[1] - low[1] < 0.2 &&
  high[1] - low[1] > 0.04 &&
  low[1] > 0.55 &&
  Math.min(high[2] - nose.z, tail.z - low[2]) < 0.45
    ? 1
    : 0;
const HUE = 0.25,
  STEP = 3,
  GREY = 0.2;
const coat = (order: [string, number][]) => {
  const cells = order
      .map(([t, m2]) => ({ t, m2, rgb: t.split(",").map(Number) }))
      .filter(({ rgb }) => Math.max(...rgb) > 5),
    [body] = cells,
    top = (c: (typeof cells)[number]) => Math.max(...c.rgb),
    dye = (c: (typeof cells)[number]) => (top(c) - Math.min(...c.rgb)) / top(c),
    way = (c: (typeof cells)[number]) => c.rgb.map((v) => v / top(c)),
    like = (a: (typeof cells)[number], b: (typeof cells)[number]) =>
      Math.hypot(...way(a).map((v, k) => v - way(b)[k])) < HUE;
  return new Map<string, number>(
    cells.flatMap((c): [string, number][] =>
      like(c, body) && Math.abs(top(c) - top(body)) <= STEP
        ? [[c.t, 255]]
        : dye(c) > GREY && c.m2 > 0.25
          ? [[c.t, 120]]
          : [],
    ),
  );
};
const list: Record<string, unknown>[] = [];
let sound = true;
for (const [id, [file, paints]] of Object.entries(CARS)) {
  const raw = await load(file),
    isles = islands(raw),
    wheels = wheelsOf(isles),
    part = new Uint8Array(raw.rgb.length),
    badge = new Uint8Array(raw.rgb.length),
    low = new Vector3(Infinity, Infinity, Infinity),
    high = low.clone().negate(),
    a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    area = new Map<string, number>(),
    key = (rgb: number[]) => rgb.map((q) => q >> 3).join();
  for (let k = 0; k < raw.at.length; k += 3) {
    a.fromArray(raw.at, k);
    low.min(a);
    high.max(a);
  }
  for (const isle of isles) {
    const own = wheelAt(wheels, isle) + 1,
      mark = emblem(isle, low, high);
    for (const k of isle.corners) {
      part[k] = own;
      badge[k] = mark;
    }
    if (mark)
      console.log(id, "badge off", isle.low.map((v) => v.toFixed(2)).join(), isle.high.map((v) => v.toFixed(2)).join());
  }
  const pick = (own: (k: number) => boolean) => {
      const at3: number[] = [],
        index: number[] = [];
      for (let t = 0; t < raw.index.length; t += 3)
        if (own(raw.index[t])) {
          at3.push(t / 3);
          index.push(...raw.index.slice(t, t + 3));
        }
      return { at3, index };
    },
    body = pick((k) => !badge[k]),
    turning = pick((k) => part[k] > 0),
    sides = Array.from({ length: raw.index.length / 3 }, () => ({ front: false, back: false }));
  for (const { at3, index } of [body, turning])
    seen({ at: raw.at, index }).forEach((s, k) => {
      sides[at3[k]] = s;
    });
  for (let t = 0; t < sides.length; t += 1) {
    const [i, j, l] = raw.index.slice(t * 3, t * 3 + 3);
    a.fromArray(raw.at, i * 3);
    b.fromArray(raw.at, j * 3).sub(a);
    c.fromArray(raw.at, l * 3).sub(a);
    if (!raw.glass[i] && a.y > low.y + 0.45 && (sides[t].front || sides[t].back))
      area.set(key(raw.rgb[i]), (area.get(key(raw.rgb[i])) ?? 0) + b.cross(c).length() / 2);
  }
  const order = [...area].sort((x, y) => y[1] - x[1]);
  console.log(
    id,
    order
      .slice(0, 9)
      .map(([t, s]) => `${t}:${s.toFixed(2)}`)
      .join("  "),
  );
  const shades = coat(order),
    shell = heap(),
    counts = { kept: 0, flipped: 0, both: 0, hidden: 0 };
  const kindOf = (k: number) => {
    const [r, q, s] = raw.rgb[k],
      z = raw.at[k * 3 + 2],
      end = Math.min(z - low.z, high.z - z) < 0.5 && raw.at[k * 3 + 1] < 1.4;
    return part[k]
      ? KIND.plain
      : raw.glass[k]
        ? KIND.glass
        : paints && shades.has(key(raw.rgb[k]))
          ? KIND.paint
          : end && r > 150 && q < 70 && s < 90
            ? KIND.brake
            : end && Math.max(r, q, s) > 200 && !(r > 200 && q > 90 && s < 90)
              ? KIND.lamp
              : KIND.plain;
  };
  const corner = (k: number, sign: number) => {
    const kind = kindOf(k);
    return shell.point(
      raw.at.slice(k * 3, k * 3 + 3),
      raw.up.slice(k * 3, k * 3 + 3).map((v) => v * sign),
      kind === KIND.paint
        ? Array<number>(3).fill(shades.get(key(raw.rgb[k])) ?? 0)
        : raw.rgb[k].map((v) => Math.round(linear(v) * 255)),
      kind,
      part[k],
    );
  };
  for (let t = 0; t < sides.length; t += 1) {
    const { front, back } = sides[t],
      [i, j, l] = raw.index.slice(t * 3, t * 3 + 3);
    counts[front && back ? "both" : front ? "kept" : back ? "flipped" : "hidden"] += 1;
    if (front) shell.face(corner(i, 1), corner(j, 1), corner(l, 1));
    if (back) shell.face(corner(i, -1), corner(l, -1), corner(j, -1));
  }
  const at = new Float32Array(shell.at),
    up = new Float32Array(shell.up),
    index = new Uint32Array(shell.index),
    attr = looksOf(shell.up, shell.tone),
    extra: Extra = {
      COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(shell.tone), true],
      _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(shell.part), false],
    };
  const told: string[] = [];
  let fine: Shell | null = null;
  const levels: [string, Uint32Array][] = [
    ["near", index],
    ["far", plainer(index, at, shell.tone, attr, GOAL[id] ?? 2400)],
  ];
  for (const [level, tris] of levels) {
    const path = `${to}/rides/${id}-${level}.glb`,
      count = await write(path, at, up, extra, tris),
      [slack, most] = LIMIT[level],
      made = await shellOf(path),
      h = holes({ at: raw.at, index: body.index }, made, slack),
      bad = worst(h),
      ink = fine ? worst(smears(fine, made, LIMIT.ink[0])) : 0;
    fine ??= made;
    if (ink > LIMIT.ink[1]) {
      sound = false;
      console.error(id, level, "SMEARED PAINT");
    }
    if (bad > most) {
      sound = false;
      console.error(id, level, "HAS HOLES", JSON.stringify(h));
    }
    told.push(
      `${level} ${count} tris ${(statSync(path).size / 1e3).toFixed(0)} KB, holes ${(bad * 100).toFixed(2)}%, wrong colour ${(ink * 100).toFixed(2)}%`,
    );
  }
  console.log(id, JSON.stringify(counts), told.join("; "));
  list.push({
    id: `${id}`,
    paints,
    long: +(high.z - low.z).toFixed(2),
    wide: +(high.x - low.x).toFixed(2),
    tall: +(high.y - low.y).toFixed(2),
    front: +high.z.toFixed(2),
    rear: +low.z.toFixed(2),
    wheels: wheels.map((w) => [w.x, w.y, w.z, w.r].map((v) => +v.toFixed(3))),
  });
}
if (!sound) process.exit(1);
writeFileSync(`${to}/rides/index.json`, JSON.stringify(list));
