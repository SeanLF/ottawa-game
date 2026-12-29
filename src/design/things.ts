import * as THREE from "three";
import { z } from "zod";
import { type Look, surfaceNames } from "../contracts/surfaces.ts";
import raw from "../contracts/things.json" with { type: "json" };

const text = z.string().min(1),
  id = text.regex(/^[a-z0-9][a-z0-9_-]*:[a-z0-9][a-z0-9_-]*$/),
  tag = text.regex(/^#[a-z0-9][a-z0-9_-]*$/),
  ref = z.union([id, tag]),
  number = z.number(),
  positive = number.positive(),
  point = z.tuple([number, number, number]),
  size = z.union([positive, point]),
  surfaceName = z.enum(surfaceNames),
  turn = z.union([number, point]),
  channel = number.min(0).max(1),
  tint = z.tuple([channel, channel, channel]);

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
  long: positive.optional(),
  tints: z.record(text, tint).optional(),
  socket: text.optional(),
  text: text.optional(),
});
const change = part.partial().strict(),
  edit = change.nullable(),
  named = part.nullable(),
  socket = z.strictObject({
    at: point,
    turn: turn.optional(),
    takes: z.array(text).min(1),
    empty: z.number().min(0).max(1).optional(),
  });
export const thing = z
  .strictObject({
    id,
    extends: id.optional(),
    far: z.union([z.literal("none"), id]),
    parts: z.record(text, named).optional(),
    sockets: z.record(text, socket).optional(),
    variants: z.record(text, z.record(text, edit)).optional(),
    tags: z.array(text).optional(),
    solid: z.array(z.tuple([number, number, positive])).optional(),
  })
  .refine((item) => item.extends !== undefined || (item.parts !== undefined && Object.keys(item.parts).length > 0), {
    path: ["parts"],
    message: "a thing needs parts or extends",
  });
export const row = z.union([leaf, thing]);
export type Leaf = z.infer<typeof leaf>;
export type Part = z.infer<typeof part>;
export type Change = z.infer<typeof change>;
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
  long?: Part["long"];
  tints?: Part["tints"];
}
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
interface Effective {
  item: Thing;
  parts: Record<string, Part>;
  tags: string[];
}
const MAX_DEPTH = 6;
const isThing = (item: Row): item is Thing => !("shape" in item);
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
const editParts = (
  parts: Record<string, Part>,
  changes: Record<string, Change | null> | undefined,
): Record<string, Part> => {
  const out = { ...parts };
  for (const [name, change] of Object.entries(changes ?? {})) {
    if (change === null) delete out[name];
    else out[name] = { ...out[name], ...change } as Part;
  }
  return out;
};
const editNamed = (
  parts: Record<string, Part>,
  changes: Record<string, Part | null> | undefined,
): Record<string, Part> => {
  const out = { ...parts };
  for (const [name, change] of Object.entries(changes ?? {})) {
    if (change === null) delete out[name];
    else out[name] = change;
  }
  return out;
};
const mergeVariants = (base: Thing["variants"], own: Thing["variants"]): Thing["variants"] => {
  const out: NonNullable<Thing["variants"]> = { ...(base ?? {}) };
  for (const [name, change] of Object.entries(own ?? {})) out[name] = { ...(out[name] ?? {}), ...change };
  return Object.keys(out).length ? out : undefined;
};
const extendThing = (walk: Walk, item: Thing, seen: string[]): Effective => {
  if (seen.includes(item.id)) throw new Error(`cycle at ${item.id}`);
  if (!item.extends)
    return {
      item,
      parts: Object.fromEntries(
        Object.entries(item.parts ?? {}).filter((entry): entry is [string, Part] => entry[1] !== null),
      ),
      tags: item.tags ?? [],
    };
  const parent = walk.found.get(item.extends);
  if (!parent || !isThing(parent)) throw new Error(`unknown id ${item.extends}`);
  const base = extendThing(walk, parent, [...seen, item.id]);
  const variants = mergeVariants(base.item.variants, item.variants);
  const sockets = { ...(base.item.sockets ?? {}), ...(item.sockets ?? {}) };
  return {
    item: {
      ...base.item,
      ...item,
      variants,
      sockets: Object.keys(sockets).length ? sockets : undefined,
    },
    parts: editNamed(base.parts, item.parts),
    tags: item.tags ?? base.tags,
  };
};
const version = (item: Thing, variant: string | undefined, parts: Record<string, Part>): Record<string, Part> => {
  if (variant === undefined) return parts;
  const changes = item.variants?.[variant];
  if (!changes) throw new Error(`unknown variant ${variant} of ${item.id}`);
  return editParts(parts, changes);
};
const tagsOf = (walk: Walk, item: Thing): string[] => extendThing(walk, item, []).tags;
const childFor = (walk: Walk, own: Part, key: string, path: string): Row => {
  if (!own.use.startsWith("#")) {
    const child = walk.found.get(own.use);
    if (!child) throw new Error(`unknown id ${own.use}`);
    return child;
  }
  const wanted = own.use.slice(1);
  const candidates = walk.list.filter(isThing).filter((one) => tagsOf(walk, one).includes(wanted));
  if (!candidates.length) throw new Error(`no thing with tag ${own.use}`);
  return pick(candidates, walk.options.seed ?? 0, path, key);
};
const socketBase = (walk: Walk, item: Thing, own: Part, where: Where): THREE.Matrix4 => {
  if (!own.socket) return where.parent.clone();
  const spot = item.sockets?.[own.socket];
  if (!spot) throw new Error(`unknown socket ${own.socket} on ${item.id}`);
  return where.parent.clone().multiply(matrixOf(spot.at, spot.turn, new THREE.Vector3(1, 1, 1)));
};
const placePart = (walk: Walk, item: Thing, own: Part, where: Where, key: string): void => {
  const child = childFor(walk, own, key, where.path);
  const scale = own.scale === undefined ? new THREE.Vector3(1, 1, 1) : vector(own.scale);
  const base = socketBase(walk, item, own, where).multiply(matrixOf(own.at, own.turn, scale));
  if (isThing(child)) {
    atThing(walk, child, own.variant, { parent: base, depth: where.depth + 1, path: `${where.path}/${key}` });
    return;
  }
  const leafSize = child.size === undefined ? new THREE.Vector3(1, 1, 1) : vector(child.size);
  const leafMatrix = base.multiply(new THREE.Matrix4().makeScale(leafSize.x, leafSize.y, leafSize.z));
  const text = own.text ?? child.text;
  walk.out.push({
    leaf: child.id,
    matrix: leafMatrix.toArray(),
    surface: child.surface as Look,
    ...(text === undefined ? {} : { text }),
    ...(own.long === undefined ? {} : { long: own.long }),
    ...(own.tints === undefined ? {} : { tints: own.tints }),
  });
};
const candidateThings = (walk: Walk, takes: string[]): Thing[] =>
  walk.list.filter(isThing).filter((candidate) => tagsOf(walk, candidate).some((tag) => takes.includes(tag)));
const chosenByRow = (walk: Walk, name: string, chosen: string, takes: string[]): Thing => {
  const exact = walk.found.get(chosen);
  if (!exact || !isThing(exact) || !tagsOf(walk, exact).some((tag) => takes.includes(tag)))
    throw new Error(`socket ${name} refuses ${chosen}`);
  return exact;
};
const fillSocket = (walk: Walk, name: string, spot: Socket, where: Where): void => {
  const chosen = walk.options.sockets?.[name];
  const source = walk.options.seed ?? 0;
  if (chosen !== undefined) {
    const target = chosenByRow(walk, name, chosen, spot.takes);
    const base = placedAt(where.parent, spot);
    atThing(walk, target, undefined, { parent: base, depth: where.depth + 1, path: `${where.path}:${name}` });
    return;
  }
  const candidates = candidateThings(walk, spot.takes);
  if (!candidates.length) return;
  const empty = spot.empty ?? 0;
  if (empty > 0 && hash(`${source}|${where.path}|${name}|empty`) / 4294967296 < empty) return;
  const target = pick(candidates, source, where.path, name);
  const base = placedAt(where.parent, spot);
  atThing(walk, target, undefined, { parent: base, depth: where.depth + 1, path: `${where.path}:${name}` });
};
const placedAt = (parent: THREE.Matrix4, spot: Socket): THREE.Matrix4 =>
  parent.clone().multiply(matrixOf(spot.at, spot.turn, new THREE.Vector3(1, 1, 1)));
const atThing = (walk: Walk, original: Thing, variant: string | undefined, where: Where): void => {
  if (where.depth > MAX_DEPTH) throw new Error(`too deep at ${original.id}`);
  if (walk.stack.includes(original.id)) throw new Error(`cycle at ${original.id}`);
  walk.stack.push(original.id);
  const effective = extendThing(walk, original, []);
  const parts = version(effective.item, variant, effective.parts);
  for (const [key, own] of Object.entries(parts)) placePart(walk, effective.item, own, where, key);
  for (const [name, spot] of Object.entries(effective.item.sockets ?? {})) fillSocket(walk, name, spot, where);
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
  const scale = root.size === undefined ? new THREE.Vector3(1, 1, 1) : vector(root.size);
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
