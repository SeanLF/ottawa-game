import * as THREE from "three";
import { once } from "../core/once.ts";

export const plain = ({ scene: root }: { scene: THREE.Group }): THREE.BufferGeometry => {
  const out = new THREE.BufferGeometry();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = o.geometry,
      count = g.getAttribute("position").count;
    for (const [name, from, size] of [
      ["position", "position", 3],
      ["normal", "normal", 3],
      ["uv", "uv", 2],
      ["joints", "skinIndex", 4],
      ["shares", "skinWeight", 4],
      ["garb", "_garb", 1],
      ["puff", "_puff", 1],
    ] as const) {
      const a = g.getAttribute(from),
        data = new Float32Array(count * size);
      out.setAttribute(name, new THREE.BufferAttribute(data, size));
      if (!a) continue;
      for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
    }
    out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
  });
  return out;
};
export const packed = (from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const to = new THREE.BufferGeometry().setIndex(from.getIndex()),
    kind = from.getAttribute("kind"),
    garb = kind ?? from.getAttribute("garb"),
    puff = kind ?? from.getAttribute("puff"),
    joints = from.getAttribute("joints").clone(),
    weights = from.getAttribute("shares"),
    normal = from.getAttribute("normal"),
    count = joints.count,
    shares = kind ? weights.clone() : new THREE.Uint16BufferAttribute(count * 4, 4, true),
    up = kind ? normal : new THREE.Int16BufferAttribute(count * 4, 4, true);
  for (let k = 0; k < count; k += 1) {
    joints.setW(k, garb.getX(k));
    if (kind) shares.setW(k, kind.getY(k));
    else {
      shares.setXYZW(k, weights.getX(k), weights.getY(k), weights.getZ(k), puff.getX(k));
      up.setXYZ(k, normal.getX(k), normal.getY(k), normal.getZ(k));
    }
  }
  return to
    .setAttribute("position", from.getAttribute("position"))
    .setAttribute("normal", up)
    .setAttribute("uv", from.getAttribute("uv"))
    .setAttribute("joints", joints)
    .setAttribute("shares", shares);
};

export const pedestrian = (file: string, load: () => Promise<{ scene: THREE.Group }>) =>
  once(file, async () => packed(plain(await load())));

export const share = (to: THREE.BufferGeometry, from: THREE.BufferGeometry): THREE.BufferGeometry => {
  for (const [name, a] of Object.entries(from.attributes)) to.setAttribute(name, a);
  return to.setIndex(from.getIndex());
};
