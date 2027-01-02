import * as THREE from "three";
import { type Fixture, fixtureLight, type GlowLight } from "./lamps.ts";
import rules from "./light-emitters.json" with { type: "json" };
import { codeOf } from "./printed-faces.ts";
import { FLOOD, GLOW } from "./shape-primitives.ts";

const BRIGHT = 0.85,
  APART = 2.5,
  MOST = 6;
export interface Emitter {
  at: [x: number, y: number, z: number];
  surface?: { area: number; normal: [number, number, number] };
}
type Glow = { kelvin: number } & ({ lumens: number } | { lumensPerBulb: number } | { lumensPerSquareMetre: number });
const kinds: Readonly<Partial<Record<string, Glow>>> = rules.kinds;
const toLight = (at: THREE.Vector3, lumens: number, kelvin: number): GlowLight => ({
  lumens,
  kelvin,
  at: [at.x, -at.z, at.y],
});
const clusters = (points: THREE.Vector3[]): THREE.Vector3[][] => {
  if (!points.length) return [];
  const box = new THREE.Box3().setFromPoints(points),
    size = box.getSize(new THREE.Vector3()),
    long = Math.max(size.x, size.y, size.z),
    axis = size.x === long ? "x" : size.y === long ? "y" : "z",
    count = Math.min(MOST, Math.max(1, Math.round(long / APART))),
    parts = Array.from({ length: count }, (): THREE.Vector3[] => []);
  for (const point of points)
    parts[Math.min(count - 1, Math.floor(((point[axis] - box.min[axis]) / (long || 1)) * count))].push(point);
  return parts.filter((part) => part.length);
};
const nearestCentre = (points: THREE.Vector3[]): THREE.Vector3 => {
  const mid = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).divideScalar(points.length);
  return points.reduce((best, point) => (point.distanceToSquared(mid) < best.distanceToSquared(mid) ? point : best));
};
const sparksOf = (mesh: THREE.Mesh, home: THREE.Matrix4): THREE.Vector3[] => {
  const { position, dye, color } = mesh.geometry.attributes,
    whole = mesh.name === "glow",
    tint = whole ? color : dye,
    place = home.clone().multiply(mesh.matrixWorld);
  if (!position || !(whole || dye)) return [];
  if (mesh instanceof THREE.InstancedMesh) {
    if (!mesh.count) return [];
    const copy = new THREE.Matrix4();
    mesh.getMatrixAt(0, copy);
    place.multiply(copy);
  }
  const points: THREE.Vector3[] = [];
  for (let k = 0; k < position.count; k += 1) {
    if (!whole && ![GLOW, FLOOD].includes(codeOf(dye.getW(k)))) continue;
    if (tint && Math.max(tint.getX(k), tint.getY(k), tint.getZ(k)) < BRIGHT) continue;
    points.push(new THREE.Vector3().fromBufferAttribute(position, k).applyMatrix4(place));
  }
  return points;
};

const linked = (geometry: THREE.BufferGeometry): number[] => {
  const position = geometry.getAttribute("position"),
    index = geometry.getIndex(),
    count = position.count,
    parent = Array.from({ length: count }, (_, k) => k),
    find = (k: number): number => (parent[k] === k ? k : (parent[k] = find(parent[k]))),
    join = (a: number, b: number): void => {
      const ra = find(a),
        rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    },
    seen = new Map<string, number>();
  for (let k = 0; k < count; k += 1) {
    const id = [position.getX(k), position.getY(k), position.getZ(k)].map((v) => Math.round(v * 200)).join(","),
      had = seen.get(id);
    if (had === undefined) seen.set(id, k);
    else join(k, had);
  }
  const tri = index ? index.count / 3 : count / 3,
    corner = (t: number, q: number): number => (index ? index.getX(t * 3 + q) : t * 3 + q);
  for (let t = 0; t < tri; t += 1) {
    const a = corner(t, 0),
      b = corner(t, 1),
      c = corner(t, 2);
    join(a, b);
    join(b, c);
  }
  return parent;
};
export const emittersOf = (geometry: THREE.BufferGeometry): [number, number, number][] => {
  const position = geometry.getAttribute("position"),
    dye = geometry.getAttribute("dye"),
    parent = position && dye && linked(geometry);
  if (!position || !dye || !parent) return [];
  const at = (k: number): [number, number, number] => [position.getX(k), position.getY(k), position.getZ(k)],
    find = (k: number): number => (parent[k] === k ? k : (parent[k] = find(parent[k]))),
    groups = new Map<number, number[]>();
  for (let k = 0; k < position.count; k += 1)
    if ([GLOW, FLOOD].includes(codeOf(dye.getW(k)))) {
      const root = find(k),
        list = groups.get(root) ?? [];
      list.push(k);
      groups.set(root, list);
    }
  const points = [...groups.values()]
    .filter((list) => list.some((k) => Math.max(dye.getX(k), dye.getY(k), dye.getZ(k)) >= BRIGHT))
    .map((list): [number, number, number] => {
      const sum = list.reduce((acc, k) => acc.map((v, q) => v + at(k)[q]), [0, 0, 0]);
      return [sum[0] / list.length, sum[1] / list.length, sum[2] / list.length];
    });
  const merged: { sum: [number, number, number]; count: number }[] = [];
  for (const point of points) {
    const near = merged.find(({ sum, count }) => Math.hypot(...sum.map((v, q) => v / count - point[q])) < 0.26);
    if (near) {
      near.sum = near.sum.map((v, q) => v + point[q]) as [number, number, number];
      near.count += 1;
    } else merged.push({ sum: [...point], count: 1 });
  }
  return merged.map(({ sum, count }) => sum.map((v) => v / count) as [number, number, number]);
};
const fixturesOf = (object: THREE.Object3D, origin: THREE.Vector3): GlowLight[] | null => {
  const out: GlowLight[] = [];
  object.traverse((node) => {
    const list = node.userData.lamps as Fixture[] | undefined;
    if (!list?.length) return;
    for (const fixture of list) {
      const at = node.localToWorld(new THREE.Vector3(...fixture.at)).sub(origin);
      out.push(fixtureLight({ ...fixture, at: [at.x, -at.z, at.y] }));
    }
  });
  return out.length ? out : null;
};
export const glowsOf = (object: THREE.Object3D, kind: string, origin = new THREE.Vector3()): GlowLight[] => {
  object.updateWorldMatrix(true, true);
  const fixed = fixturesOf(object, origin);
  if (fixed) return fixed;
  const string = kind.startsWith("lights_"),
    rule = string ? rules.string : kinds[kind];
  if (rule) {
    const emitters: { at: THREE.Vector3; area?: number; toward?: GlowLight["toward"] }[] = [];
    object.traverse((node) => {
      for (const { at, surface } of (node.userData.emitters as Emitter[] | undefined) ?? []) {
        emitters.push({
          at: node.localToWorld(new THREE.Vector3(...at)).sub(origin),
          area: surface?.area,
          toward: surface && new THREE.Vector3(...surface.normal).transformDirection(node.matrixWorld).toArray(),
        });
      }
    });
    if (string)
      return clusters(emitters.map(({ at }) => at)).map((part) =>
        toLight(nearestCentre(part), part.length * rules.string.lumensPerBulb, rules.string.kelvin),
      );
    return emitters.map(({ at, area, toward }) => {
      const lumens =
        "lumens" in rule
          ? rule.lumens / emitters.length
          : "lumensPerBulb" in rule
            ? rule.lumensPerBulb
            : rule.lumensPerSquareMetre * (area ?? 0);
      return { ...toLight(at, lumens, rule.kelvin), toward };
    });
  }
  const home = new THREE.Matrix4().makeTranslation(origin.clone().negate()),
    points: THREE.Vector3[] = [];
  object.traverse((node) => {
    if (node instanceof THREE.Mesh) points.push(...sparksOf(node, home));
  });
  return clusters(points).map((part) =>
    toLight(nearestCentre(part), (rules.fallback.lumens * part.length) / points.length, rules.fallback.kelvin),
  );
};
