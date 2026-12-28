import * as THREE from "three";
import { z } from "zod";
import { type Look, surfaceNames } from "./surfaces.ts";
import raw from "./things.json" with { type: "json" };

const text = z.string().min(1),
  id = text.regex(/^[a-z0-9][a-z0-9_-]*:[a-z0-9][a-z0-9_-]*$/),
  tag = text.regex(/^#[a-z0-9][a-z0-9_-]*$/),
  ref = z.union([id, tag]),
  number = z.number(),
  positive = number.positive(),
  point = z.tuple([number, number, number]),
  size = z.union([positive, point]),
  surfaceName = z.enum(surfaceNames),
  turn = z.union([number, point]);

export const leaf = z.strictObject({
  id,
  shape: text,
  surface: surfaceName,
  size: size.optional(),
  text: text.optional(),
});
export const part = z.strictObject({
  use: ref,
  at: point,
  turn: turn.optional(),
  scale: size.optional(),
  variant: text.optional(),
  socket: text.optional(),
  text: text.optional(),
});
const change = part.partial().strict();
const socket = z.strictObject({
  at: point,
  turn: turn.optional(),
  takes: z.array(text).min(1),
});
export const thing = z
  .strictObject({
    id,
    extends: id.optional(),
    parts: z.array(part).min(1).optional(),
    sockets: z.record(text, socket).optional(),
    variants: z.record(text, z.record(text, change)).optional(),
    tags: z.array(text).optional(),
    solid: z.array(z.tuple([number, number, positive])).optional(),
  })
  .refine((item) => item.parts !== undefined || item.extends !== undefined, {
    path: ["parts"],
    message: "a thing needs parts or extends",
  });
export const row = z.union([leaf, thing]);
export type Leaf = z.infer<typeof leaf>;
export type Part = z.infer<typeof part>;
export type Socket = z.infer<typeof socket>;
export type Thing = z.infer<typeof thing>;
export type Row = z.infer<typeof row>;
export const rows = z.array(row).parse(raw) as Row[];
const index = (list: readonly Row[]): Map<string, Row> => {
  const found = new Map<string, Row>();
  for (const item of list) {
    if (found.has(item.id)) throw new Error(`duplicate thing ${item.id}`);
    found.set(item.id, item);
  }
  return found;
};
export const table = index(rows);
export const packRows = (...packs: readonly (readonly Row[])[]): Row[] => {
  const merged = new Map<string, Row>();
  for (const pack of packs) for (const item of pack) merged.set(item.id, item);
  return [...merged.values()];
};

export interface ResolveOptions {
  variant?: string;
  seed?: number;
  sockets?: Record<string, string>;
}
export interface Flat {
  leaf: string;
  matrix: number[];
  surface: Look;
  text?: string;
}
const MAX_DEPTH = 6;
const isThing = (item: Row): item is Thing => "parts" in item;
const vector = (value: number | readonly [number, number, number]): THREE.Vector3 =>
  typeof value === "number" ? new THREE.Vector3(value, value, value) : new THREE.Vector3(...value);
const rotation = (turn: Part["turn"]): THREE.Quaternion => {
  const q = new THREE.Quaternion();
  if (Array.isArray(turn)) q.setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2]));
  else if (typeof turn === "number") q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  return q;
};
const matrixOf = (at: readonly [number, number, number], turn: Part["turn"], scale: THREE.Vector3): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(...at), rotation(turn), scale);
const hash = (value: string): number => {
  let h = 2166136261;
  for (let k = 0; k < value.length; k += 1) {
    h ^= value.charCodeAt(k);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const pick = (candidates: Thing[], seed: number, path: string, name: string): Thing => {
  const sorted = [...candidates].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[hash(`${seed}|${path}|${name}`) % sorted.length];
};
const changedParts = (item: Thing, variant: string | undefined, parts: Part[]): Part[] => {
  if (variant === undefined) return parts;
  const changes = item.variants?.[variant];
  if (!changes) throw new Error(`unknown variant ${variant} of ${item.id}`);
  const out = [...parts];
  for (const [key, change] of Object.entries(changes)) {
    const at = Number(key);
    if (!Number.isInteger(at) || at < 0 || at >= out.length) throw new Error(`no part ${key} in ${item.id}`);
    out[at] = { ...out[at], ...change };
  }
  return out;
};
interface Effective {
  item: Thing;
  parts: Part[];
  tags: string[];
}
const mergeMaps = <T>(base: Record<string, T> | undefined, own: Record<string, T> | undefined): Record<string, T> => ({
  ...(base ?? {}),
  ...(own ?? {}),
});
const extendThing = (walk: Walk, item: Thing, seen: string[]): Effective => {
  if (!item.extends) return { item, parts: item.parts ?? [], tags: item.tags ?? [] };
  if (seen.includes(item.id)) throw new Error(`cycle at ${item.id}`);
  const parent = walk.found.get(item.extends);
  if (!parent || !isThing(parent)) throw new Error(`unknown id ${item.extends}`);
  const base = extendThing(walk, parent, [...seen, item.id]);
  const variants = mergeMaps(base.item.variants, item.variants);
  return {
    item: {
      ...base.item,
      ...item,
      variants: Object.keys(variants).length ? variants : undefined,
      sockets: mergeMaps(base.item.sockets, item.sockets),
    },
    parts: item.parts ?? base.parts,
    tags: item.tags ?? base.tags,
  };
};
const leafScale = (partScale: Part["scale"], leafSize: Leaf["size"]): THREE.Vector3 => {
  const base = partScale === undefined ? new THREE.Vector3(1, 1, 1) : vector(partScale);
  return leafSize === undefined ? base : base.multiply(vector(leafSize));
};
interface Walk {
  list: readonly Row[];
  found: Map<string, Row>;
  options: ResolveOptions;
  out: Flat[];
  stack: string[];
}
interface Where {
  parent: THREE.Matrix4;
  depth: number;
  path: string;
}
const placedAt = (parent: THREE.Matrix4, at: readonly [number, number, number], turn: Part["turn"]): THREE.Matrix4 =>
  parent.clone().multiply(matrixOf(at, turn, new THREE.Vector3(1, 1, 1)));
const socketBase = (walk: Walk, item: Thing, own: Part, where: Where): THREE.Matrix4 => {
  if (!own.socket) return where.parent;
  const spot = item.sockets?.[own.socket];
  if (!spot) throw new Error(`unknown socket ${own.socket} on ${item.id}`);
  return placedAt(where.parent, spot.at, spot.turn);
};
const childFor = (walk: Walk, own: Part, key: string, path: string): Row => {
  if (!own.use.startsWith("#")) {
    const child = walk.found.get(own.use);
    if (!child) throw new Error(`unknown id ${own.use}`);
    return child;
  }
  const tag = own.use.slice(1);
  const candidates = walk.list.filter(isThing).filter((one) => (one.tags ?? []).includes(tag));
  if (!candidates.length) throw new Error(`no thing with tag ${own.use}`);
  return pick(candidates, walk.options.seed ?? 0, path, key);
};
const placePart = (walk: Walk, item: Thing, own: Part, where: Where, key: string): void => {
  const child = childFor(walk, own, key, where.path);
  const base = socketBase(walk, item, own, where).multiply(matrixOf(own.at, own.turn, new THREE.Vector3(1, 1, 1)));
  if (isThing(child)) {
    atThing(walk, child, own.variant, { parent: base, depth: where.depth + 1, path: `${where.path}/${key}` });
    return;
  }
  const scale = leafScale(own.scale, child.size);
  const leafMatrix = base.multiply(new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z));
  const text = own.text ?? child.text;
  walk.out.push({
    leaf: child.id,
    matrix: leafMatrix.toArray(),
    surface: child.surface as Look,
    ...(text === undefined ? {} : { text }),
  });
};
const candidateThings = (walk: Walk, takes: string[]): Thing[] =>
  walk.list.filter(isThing).filter((candidate) => (candidate.tags ?? []).some((tag) => takes.includes(tag)));
const chosenByRow = (walk: Walk, name: string, chosen: string, takes: string[]): Thing => {
  const exact = walk.found.get(chosen);
  if (!exact || !isThing(exact) || !(exact.tags ?? []).some((tag) => takes.includes(tag)))
    throw new Error(`socket ${name} refuses ${chosen}`);
  return exact;
};
const fillSocket = (walk: Walk, item: Thing, name: string, spot: Socket, where: Where): void => {
  const chosen = walk.options.sockets?.[name];
  const picked = chosen === undefined ? undefined : chosenByRow(walk, name, chosen, spot.takes);
  const candidates = picked ? [picked] : candidateThings(walk, spot.takes);
  if (!candidates.length) return;
  const target = picked ?? pick(candidates, walk.options.seed ?? 0, where.path, name);
  const base = placedAt(where.parent, spot.at, spot.turn);
  atThing(walk, target, undefined, { parent: base, depth: where.depth + 1, path: `${where.path}:${name}` });
};
const atThing = (walk: Walk, original: Thing, variant: string | undefined, where: Where): void => {
  if (where.depth > MAX_DEPTH) throw new Error(`too deep at ${original.id}`);
  if (walk.stack.includes(original.id)) throw new Error(`cycle at ${original.id}`);
  walk.stack.push(original.id);
  const effective = extendThing(walk, original, []);
  const parts = changedParts(effective.item, variant, effective.parts);
  for (const [key, own] of parts.entries()) placePart(walk, effective.item, own, where, String(key));
  for (const [name, spot] of Object.entries(effective.item.sockets ?? {}))
    fillSocket(walk, effective.item, name, spot, where);
  walk.stack.pop();
};
export const resolve = (id: string, options: ResolveOptions = {}, list: readonly Row[] = rows): Flat[] => {
  const found = list === rows ? table : index(list);
  const root = found.get(id);
  if (!root) throw new Error(`unknown id ${id}`);
  const walk: Walk = { list, found, options, out: [], stack: [] };
  const base = new THREE.Matrix4();
  if (isThing(root)) {
    atThing(walk, root, options.variant, { parent: base, depth: 0, path: id });
    return walk.out;
  }
  const scale = leafScale(undefined, root.size);
  walk.out.push({
    leaf: root.id,
    matrix: base.multiply(new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z)).toArray(),
    surface: root.surface as Look,
    ...(root.text === undefined ? {} : { text: root.text }),
  });
  return walk.out;
};
export const things = rows.filter(isThing);
export const leaves = rows.filter((item): item is Leaf => !isThing(item));
