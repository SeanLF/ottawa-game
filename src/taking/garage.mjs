import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { Matrix3, Matrix4, Vector3 } from "three";
import { slim, writer } from "../../glb.mjs";
import { KIND } from "../people/shapes.mjs";
import { heap, io } from "../people/source.mjs";
import specs from "./garage.json" with { type: "json" };

/** The player's own rides, captured by capture.py, as vehicles of the street: metres, z ahead, with near and far shape. */
const [from, to] = process.argv.slice(2), write = writer(io, true), list = [], AHEAD = new Matrix4().makeRotationY(-Math.PI / 2), RED = 0.45;
for (const [id, spec] of Object.entries(specs)) {
  for (const level of ["near", "far"]) if (existsSync(`${to}/${id}-1-${level}.glb`)) throw new Error(`${id}-1 is there already and the page may read it: choose a new name`);
  const h = heap(), low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), wheels = [], v = new Vector3(), n = new Vector3(), pieces = JSON.parse(readFileSync(`${from}/${spec.from ?? id}.json`, "utf8"));
  pieces.forEach((piece, at) => {
    const turn = new Matrix4().fromArray(spec.stands?.[at] ?? piece.matrix).premultiply(AHEAD), flat = new Matrix3().getNormalMatrix(turn), near = new Vector3(Infinity, Infinity, Infinity), far = near.clone().negate(), spots = [];
    for (let k = 0; k < piece.at.length; k += 3) { spots.push(v.fromArray(piece.at, k).applyMatrix4(turn).toArray()); near.min(v); far.max(v); }
    const wide = far.clone().sub(near), rolls = spec.wheel && Math.abs(wide.y - spec.wheel * 2) < 0.02 && Math.abs(wide.z - spec.wheel * 2) < 0.02, centre = near.clone().add(far).multiplyScalar(0.5);
    if (rolls) wheels.push([1, 0, +centre.y.toFixed(3), +centre.z.toFixed(3)]);
    low.min(near); high.max(far);
    const part = rolls ? wheels.length : 0, corner = (k, back) => { const tone = piece.tone.slice(k * 3, k * 3 + 3), kind = piece.glows ? (tone[0] > 0.3 && tone[1] < tone[0] * RED ? KIND.brake : KIND.lamp) : piece.clear ? KIND.glass : KIND.plain; n.fromArray(piece.up, k * 3).applyMatrix3(flat).normalize().multiplyScalar(back ? -1 : 1); return h.point(spots[k], n.toArray(), tone.map((c) => Math.round(Math.min(1, c) * 255)), kind, part); };
    for (let k = 0; k < piece.index.length; k += 3) { const [a, b, c] = piece.index.slice(k, k + 3); h.face(corner(a), corner(b), corner(c)); if (spec.both) h.face(corner(a, true), corner(c, true), corner(b, true)); }
  });
  const count = h.at.length / 3, attr = new Float32Array(count * 7), at = new Float32Array(h.at), told = [];
  for (let k = 0; k < count; k += 1) { attr.set(h.up.slice(k * 3, k * 3 + 3), k * 7); attr.set(h.tone.slice(k * 4, k * 4 + 4).map((c) => c / 255), k * 7 + 3); }
  for (const [level, goal, slack] of [["near", spec.near, 0.004], ["far", spec.far, 0.05]]) {
    const index = slim(new Uint32Array(h.index), at, attr, 7, [0.3, 0.3, 0.3, 1, 1, 1, 2], goal, slack), path = `${to}/${id}-1-${level}.glb`;
    const many = await write(path, at, new Float32Array(h.up), { COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true], _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false] }, index);
    told.push(`${level} ${many} triangles, ${(statSync(path).size / 1e3).toFixed(0)} KB`);
  }
  const size = (k) => +(high.getComponent(k) - low.getComponent(k)).toFixed(2);
  list.push({ id, file: `${id}-1`, paints: false, long: size(2), wide: size(0), tall: spec.act ? 1.85 : size(1), front: +high.z.toFixed(2), rear: +low.z.toFixed(2), parts: wheels.length ? wheels : [null], ...(spec.act && { act: spec.act }) });
  console.log(id, told.join("; "), `box ${size(0)} x ${size(1)} x ${size(2)}, lowest ${low.y.toFixed(3)}, ${wheels.length} wheels, ${h.index.length / 3} before`);
}
writeFileSync(`${to}/others-1.json`, JSON.stringify(list));
