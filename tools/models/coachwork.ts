// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { BoxGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { writer } from "./glb.ts";
import { holes, smears } from "../../src/people/hull.ts";
import { shellOf } from "../../src/people/source.ts";
const [rides] = process.argv.slice(2),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }),
  write = writer(io, true);
export const KIND = {
    plain: 0,
    sign: 32,
    glass: 64,
    inside: 80,
    turn: 96,
    paint: 128,
    chrome: 150,
    lamp: 191,
    brake: 255,
  },
  PART = { still: 0, wheel: 1, steer: 2, leaf: 3, sign: 4, fold: 5 };
export const heap = () => {
  const at = [],
    up = [],
    tone = [],
    part = [],
    index = [],
    rgb = new Color();
  const point = (p, n, colour, kind, own = [0, 0, 0, 0]) => {
    rgb.set(colour);
    at.push(...p);
    up.push(...n);
    tone.push(Math.round(rgb.r * 255), Math.round(rgb.g * 255), Math.round(rgb.b * 255), kind);
    part.push(...own);
    return at.length / 3 - 1;
  };
  const quad = (p, n, colour, kind, own) => {
    const o = p.map((q, k) =>
      point(q, Array.isArray(n[0]) ? n[k] : n, colour, kind, own?.[k] && Array.isArray(own[0]) ? own[k] : own),
    );
    index.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  };
  const add = (g, colour, kind, m = new Matrix4(), own) => {
    const c = g.clone().applyMatrix4(m),
      P = c.attributes.position,
      N = c.attributes.normal,
      base = at.length / 3;
    for (let k = 0; k < P.count; k += 1)
      point([P.getX(k), P.getY(k), P.getZ(k)], [N.getX(k), N.getY(k), N.getZ(k)], colour, kind, own);
    for (let k = 0; k < (c.index?.count ?? P.count); k += 1) index.push(base + (c.index ? c.index.getX(k) : k));
  };
  return { at, up, tone, part, index, quad, add };
};
export const put = (x, y, z, rx = 0, ry = 0, rz = 0, size = [1, 1, 1]) =>
    new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
      new Vector3(...size),
    ),
  box = (x, y, z) => new BoxGeometry(x, y, z);
const LIMIT = { holes: 0.001, shape: 0.025, ink: 0.025 },
  worst = (views, but) =>
    Math.max(
      ...Object.entries(views)
        .filter(([view]) => view !== but)
        .map(([, v]) => v),
    );
const shells = new Map();
let sound = true;
export const cast = async (id, level, h, joint) => {
  const file = `${rides}/${id}-${level}.glb`,
    fine = level === "near",
    count = await write(
      file,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["VEC4", 4, Float32Array, new Float32Array(h.part), false],
      },
      new Uint32Array(h.index),
    ),
    own = await shellOf(file);
  if (fine) shells.set(id, own);
  const near = shells.get(id),
    see = holes(own, own, 0.04),
    bad = worst(see, joint),
    shape = fine ? 0 : worst(holes(near, own, 0.12), joint),
    ink = fine ? 0 : worst(smears(near, own, 0.35), joint);
  if (bad > LIMIT.holes || shape > LIMIT.shape || ink > LIMIT.ink) sound = false;
  console.log(
    id,
    level,
    count,
    `holes ${(bad * 100).toFixed(2)}%`,
    `wrong shape ${(shape * 100).toFixed(2)}%`,
    `wrong colour ${(ink * 100).toFixed(2)}%`,
    bad > LIMIT.holes ? JSON.stringify(see) : "",
  );
  return count;
};
export const list = (rows) => {
  if (!sound) process.exit(1);
  const file = `${rides}/transit.json`,
    mine = new Set(rows.map((r) => r.id)),
    had = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).filter((r) => !mine.has(r.id)) : [];
  writeFileSync(file, JSON.stringify([...had, ...rows]));
};
