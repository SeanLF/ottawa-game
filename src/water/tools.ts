import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tinted } from "../rides/parts.ts";
import { type Held, type Tool, tools } from "./stroke.ts";

const ASH = 0xb98a55,
  EDGE = 0x8d6236,
  SHAFT = 0x23262a,
  BLADE = 0xe9e6dc;
/** A paddle: its shaft goes up along y from the first point of a `Held`, and the flat of its blade looks along z. */
export const toolOf = (name: Tool): THREE.BufferGeometry => {
  const {
      long,
      blade: [high, wide],
      thick,
      ends,
    } = tools[name],
    wood = name !== "double",
    from = ends === 2 ? -long : 0,
    tone = wood ? ASH : SHAFT,
    shaft = long - from - (high - 0.06) * ends;
  /** Widest near its end, and narrow where the shaft goes in. */
  const leaf = (s: 1 | -1): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(1, 16, 12),
      at = g.getAttribute("position");
    for (let k = 0; k < at.count; k += 1) at.setX(k, at.getX(k) * (0.8 + 0.28 * s * at.getY(k)));
    return g.scale(wide / 2, high / 2, 0.011).translate(0, s * (long - high / 2), 0);
  };
  const blade = (s: 1 | -1): THREE.BufferGeometry[] => [
    tinted(leaf(s), wood ? ASH : BLADE),
    tinted(
      new THREE.CylinderGeometry(thick * 0.55, thick, high * 0.6, 8)
        .rotateX(s > 0 ? 0 : Math.PI)
        .translate(0, s * (long - high * 0.72), 0),
      wood ? EDGE : SHAFT,
    ),
  ];
  const middle = ends === 2 ? 0 : shaft / 2,
    end =
      name === "oars"
        ? new THREE.CylinderGeometry(thick * 1.15, thick * 1.15, 0.16, 10).translate(0, 0.07, 0)
        : new THREE.CapsuleGeometry(0.018, 0.075, 4, 10).rotateZ(Math.PI / 2).translate(0, -0.012, 0);
  return mergeGeometries([
    tinted(new THREE.CylinderGeometry(thick, thick, shaft, 10).translate(0, middle, 0), tone),
    ...blade(1),
    ...(ends === 2 ? blade(-1) : [tinted(end, EDGE)]),
  ]);
};
/** One of something for every kind of paddle. */
export const forTools = <T>(make: (name: Tool) => T): Record<Tool, T> => ({
  single: make("single"),
  double: make("double"),
  oars: make("oars"),
});
const x = new THREE.Vector3(),
  y = new THREE.Vector3(),
  z = new THREE.Vector3();
/** The place of a paddle in the frame of whoever holds it, for a paddle of this size. */
export const toolAt = ({ at, way, flat }: Held, size: number, m: THREE.Matrix4): THREE.Matrix4 => {
  y.fromArray(way);
  z.fromArray(flat);
  x.crossVectors(y, z);
  return m
    .makeBasis(x.multiplyScalar(size), y.multiplyScalar(size), z.multiplyScalar(size))
    .setPosition(at[0] * size, at[1] * size, at[2] * size);
};
