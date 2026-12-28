import * as THREE from "three";

type V3 = THREE.Vector3;
export type P4 = [kind: number, open: number, sway: number, phase: number];
export type Open = (p: V3) => number;
export const CORE = 0,
  CARD = 1,
  SPRAY = 1.25,
  STEM = 2,
  BLADE = 3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export class Shape {
  spot: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  part: number[] = [];
  index: number[] = [];
  corner(p: V3, n: V3, u: number, v: number, part: P4) {
    this.spot.push(...p.toArray());
    this.normal.push(...n.toArray());
    this.uv.push(u, v);
    this.part.push(...part);
    return this.spot.length / 3 - 1;
  }
  card(mid: V3, side: V3, up: V3, out: V3, [open, sway, phase]: readonly [Open, number, number]) {
    const at = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => {
      const p = mid.clone().addScaledVector(side, x).addScaledVector(up, y);
      const n = p
        .clone()
        .sub(V(0, 0.3, 0))
        .normalize()
        .lerp(out, 0.5)
        .normalize();
      return this.corner(p, n, (x + 1) / 2, (y + 1) / 2, [CARD, open(p), sway, phase]);
    });
    this.index.push(at[0], at[1], at[2], at[0], at[2], at[3]);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.spot, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("part", new THREE.Float32BufferAttribute(this.part, 4));
    return g.setIndex(this.index);
  }
}
