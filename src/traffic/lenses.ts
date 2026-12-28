import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import table from "./lenses.json" with { type: "json" };

type Lamp = [x: number, y: number, wide: number, tall: number];
type Row = { head: Lamp; tail: Lamp; reach?: number };
const rows = table.models as unknown as Record<string, Row | undefined>;
const OUT = new THREE.Vector3(0, 0, 1);

const lens = (hit: THREE.Vector3, normal: THREE.Vector3, [, , wide, tall]: Lamp, tone: number[]) => {
  const g = new THREE.CircleGeometry(0.5, 14)
      .scale(wide, tall, 1)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(OUT, normal))
      .translate(hit.x + normal.x * 0.012, hit.y + normal.y * 0.012, hit.z + normal.z * 0.012),
    n = g.getAttribute("position").count;
  g.deleteAttribute("uv");
  return g
    .setAttribute(
      "color",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 4 }, (_, k) => tone[k % 4]),
        4,
      ),
    )
    .setAttribute("gear", new THREE.BufferAttribute(new Float32Array(n * 4), 4))
    .setAttribute("joint", new THREE.BufferAttribute(new Float32Array(n), 1));
};

const lampNear = (g: THREE.BufferGeometry, hit: THREE.Vector3, head: boolean): boolean => {
  const at = g.getAttribute("position"),
    color = g.getAttribute("color"),
    p = new THREE.Vector3();
  for (let k = 0; k < at.count; k += 1) {
    const kind = color.getW(k);
    if (
      (head ? kind >= 0.68 && kind < 0.95 : kind >= 0.95) &&
      p.fromBufferAttribute(at, k).distanceTo(hit) < table.near
    )
      return true;
  }
  return false;
};

const fitted = (body: THREE.Mesh, row: Row, end: "head" | "tail", from: number): THREE.BufferGeometry[] => {
  const lamp = row[end],
    way = end === "head" ? 1 : -1,
    ray = new THREE.Raycaster();
  ray.far = (row.reach ?? table.reach) + 0.1;
  return (lamp[0] ? [-1, 1] : [0]).flatMap((side) => {
    ray.set(new THREE.Vector3(side * lamp[0], lamp[1], from + way * 0.1), new THREE.Vector3(0, 0, -way));
    const [met] = ray.intersectObject(body);
    if (!met?.face || lampNear(body.geometry, met.point, way > 0)) return [];
    const normal = met.face.normal.clone();
    const g = lens(met.point, normal.z * way < 0 ? normal.negate() : normal, lamp, table[end]);
    if (body.geometry.hasAttribute("wheelRadius"))
      g.setAttribute("wheelRadius", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
    return [g];
  });
};

const dimmed = (g: THREE.BufferGeometry): void => {
  const at = g.getAttribute("position"),
    color = g.getAttribute("color");
  for (let k = 0; k < at.count; k += 1)
    if (at.getZ(k) < 0 && color.getW(k) >= 0.68 && color.getW(k) < 0.95) color.setW(k, 0);
};

export const lensed = (g: THREE.BufferGeometry, id: string): THREE.BufferGeometry => {
  const row = rows[id];
  if (!row) return g;
  dimmed(g);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!,
    body = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    added = [...fitted(body, row, "head", max.z), ...fitted(body, row, "tail", min.z)];
  return added.length ? mergeGeometries([g, ...added]) : g;
};
