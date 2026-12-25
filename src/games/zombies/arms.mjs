import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Box3, DataUtils, Matrix4, Vector3 } from "three";
import { bodyOf, half, keptOf, PEOPLE } from "../../people/body.mjs";
import { io } from "../../people/source.mjs";
import { writer } from "../../../glb.mjs";
import { armed } from "./grip.ts";

const [folk, pistol, out = folk] = process.argv.slice(2), WHO = "Male_Adult_08", TAKE = 2, LONG = 0.205, GRIP = [-0.02, -0.02, 0], body = bodyOf(WHO), { of, eye, held, size, moved, bones } = armed(body);
for (const name of [`arms-${TAKE}.glb`, `armed-${TAKE}.bones`, `armed-${TAKE}.json`]) if (existsSync(`${out}/${name}`)) throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
const write = writer(io, true), number = (v) => +v.toFixed(4), at = [], up = [], uv = [], index = [], garb = [];
const { parts } = JSON.parse(readFileSync(`${PEOPLE}/bound/${WHO}.json`, "utf8")), skin = parts.find((p) => p.slot.endsWith("_body")), ARM = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/, spots = new Map();
const share = (k) => skin.bones[k].reduce((a, b, q) => a + (ARM.test(body.names[b]) ? skin.weights[k][q] : 0), 0);
for (const t of skin.t) {
  if (t.some((k) => share(k) < 0.6)) continue;
  for (const k of t) {
    if (!spots.has(k)) {
      const p = new Vector3(), n = new Vector3(), v = new Vector3(skin.v[k][0], skin.v[k][2], skin.v[k][1]).multiplyScalar(0.01), w = new Vector3(skin.n[k][0], skin.n[k][2], skin.n[k][1]), sum = skin.weights[k].reduce((a, b) => a + b, 0);
      skin.bones[k].forEach((b, q) => { const by = skin.weights[k][q] / sum; if (!by) return; p.addScaledVector(v.clone().applyMatrix4(moved[b]), by); n.addScaledVector(w.clone().transformDirection(moved[b]), by); });
      spots.set(k, at.length / 3);
      at.push(...p.sub(held).toArray());
      up.push(...n.normalize().toArray());
      uv.push((Math.min(0.999, Math.max(0.001, skin.uv[k][0])) * 1024) / 1536, Math.min(0.999, Math.max(0.001, skin.uv[k][1])));
      garb.push(0);
    }
    index.push(spots.get(k));
  }
}
console.log(`arms ${await write(`${out}/arms-${TAKE}.glb`, at, up, { TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false] }, index)} triangles`, new Box3().setFromArray(at));

const gun = { at: [], up: [], tone: [], index: [] }, turn = new Matrix4().makeRotationY(-Math.PI / 2), low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate();
for (const node of (await io.read(pistol)).getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() ?? []) {
  const base = gun.at.length / 3, P = p.getAttribute("POSITION"), N = p.getAttribute("NORMAL"), I = p.getIndices(), tone = p.getMaterial().getBaseColorFactor(), m = new Matrix4().fromArray(node.getWorldMatrix());
  for (let k = 0; k < P.getCount(); k += 1) { const v = new Vector3(...P.getElement(k, [])).applyMatrix4(m); low.min(v); high.max(v); gun.at.push(...v.toArray()); gun.up.push(...new Vector3(...N.getElement(k, [])).transformDirection(turn).toArray()); gun.tone.push(...tone); }
  for (let k = 0; k < I.getCount(); k += 1) gun.index.push(base + I.getScalar(k));
}
const by = LONG / (high.x - low.x), v = new Vector3();
for (let k = 0; k < gun.at.length; k += 3) { v.fromArray(gun.at, k).sub(new Vector3(...GRIP)).multiplyScalar(by).applyMatrix4(turn); v.toArray(gun.at, k); }
if (!existsSync(`${out}/pistol-1.glb`)) console.log(`gun ${await write(`${out}/pistol-1.glb`, gun.at, gun.up, { COLOR_0: ["VEC4", 4, Float32Array, gun.tone, false] }, gun.index)} triangles, ${by.toFixed(3)} m a unit`, new Box3().setFromArray(gun.at));

const me = JSON.parse(readFileSync(`${folk}/me.json`, "utf8")), raw = readFileSync(`${folk}/me.bones`), rows = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), wide = kept.length * 12, spine = kept.indexOf(of("spine_05")), last = me.acts.look[0] + me.acts.look[1], poses = rows.slice(0, last * wide), mounts = [];
if (kept.length !== me.bones) throw new Error(`${kept.length} bones here, ${me.bones} in me.json`);
const flat = (m) => { const e = m.elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; };
for (let f = 0; f < last; f += 1) {
  const c = Array.from(rows.slice((f * kept.length + spine) * 12, (f * kept.length + spine + 1) * 12), DataUtils.fromHalfFloat), chest = new Matrix4().set(...c, 0, 0, 0, 1);
  for (const b of bones) poses.set(flat(chest.clone().multiply(moved[b])).map(half), (f * kept.length + kept.indexOf(b)) * 12);
  mounts.push(...flat(chest.multiply(new Matrix4().makeTranslation(held))).map(number));
}
writeFileSync(`${out}/armed-${TAKE}.bones`, poses);
writeFileSync(`${out}/armed-${TAKE}.json`, JSON.stringify({ frames: last, eye: eye.clone().sub(held).toArray().map(number), size: number(size), mounts }));
console.log(`${last} rows, eye ${eye.toArray().map(number)}, grip ${held.toArray().map(number)}`);
