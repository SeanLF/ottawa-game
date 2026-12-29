import * as THREE from "three";
import type { GlowLight } from "./lamps.ts";
import { FLOOD, GLOW } from "./forms.ts";
import rules from "./glows.json" with { type: "json" };
import { codeOf } from "./print.ts";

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
export const glowsOf = (object: THREE.Object3D, kind: string, origin = new THREE.Vector3()): GlowLight[] => {
  object.updateWorldMatrix(true, true);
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
