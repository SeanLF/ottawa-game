import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lensOf, lensSettings as table } from "../contracts/vehicles.ts";
import { BRAKE, LAMP } from "./lamps.ts";

type Row = NonNullable<ReturnType<typeof lensOf>>;
const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const DEPTH = 0.09;
const OFFSET = 0.008;

const fitted = (
  body: THREE.Mesh,
  [x, y, z, width, height]: NonNullable<Row["head"]>,
  end: "head" | "tail",
  side: number,
): THREE.BufferGeometry | null => {
  const way = end === "head" ? 1 : -1,
    shape = new THREE.CircleGeometry(0.5, 14).scale(width, height, 1),
    at = shape.getAttribute("position"),
    ray = new THREE.Raycaster();
  ray.far = DEPTH * 2;
  if (way < 0) shape.rotateY(Math.PI);
  for (let i = 0; i < at.count; i += 1) {
    const px = side * x + at.getX(i),
      py = y + at.getY(i);
    ray.set(new THREE.Vector3(px, py, z + way * DEPTH), new THREE.Vector3(0, 0, -way));
    const [pane] = ray.intersectObject(body);
    if (!pane) {
      shape.dispose();
      return null;
    }
    at.setXYZ(i, px, py, pane.point.z + way * OFFSET);
  }
  const n = at.count;
  shape.deleteAttribute("uv");
  shape.computeVertexNormals();
  shape
    .setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        Array.from({ length: n * 4 }, (_, i) => table[end][i % 4]),
        4,
      ),
    )
    .setAttribute("gear", new THREE.BufferAttribute(new Float32Array(n * 4), 4))
    .setAttribute("joint", new THREE.BufferAttribute(new Float32Array(n), 1));
  if (body.geometry.hasAttribute("wheelRadius"))
    shape.setAttribute("wheelRadius", new THREE.BufferAttribute(new Float32Array(n), 1));
  return shape;
};

const dimmed = (g: THREE.BufferGeometry, end: "head" | "tail"): void => {
  const color = g.getAttribute("color"),
    at = g.getAttribute("position");
  for (let i = 0; i < color.count; i += 1) {
    const kind = color.getW(i),
      lamp = end === "head" ? Math.abs(kind - LAMP) < 0.02 : kind >= BRAKE && at.getZ(i) < 0;
    if (lamp) color.setW(i, 0);
  }
};

export const lensed = (g: THREE.BufferGeometry, id: string): THREE.BufferGeometry => {
  const row = lensOf(id);
  if (!row) return g;
  const body = new THREE.Mesh(g, material),
    added: THREE.BufferGeometry[] = [];
  for (const end of ["head", "tail"] as const) {
    const pane = row[end];
    if (!pane) continue;
    const left = fitted(body, pane, end, -1),
      right = fitted(body, pane, end, 1);
    if (left && right) added.push(left, right);
    else {
      left?.dispose();
      right?.dispose();
      continue;
    }
    dimmed(g, end);
  }
  if (!added.length) return g;
  const joined = mergeGeometries([g, ...added]);
  for (const shape of added) shape.dispose();
  return joined;
};
