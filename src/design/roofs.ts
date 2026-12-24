import * as THREE from "three";
import { type Held, hold } from "../batch";
import { CELL, me, patch, uni } from "../core";
import { type Field, heightIn } from "./field";
import { links } from "./links";
import type { Ask, Plan, Roof } from "./roofplan";
import { styles } from "./styles";
import { WOOD } from "./wood.glsl";

interface Roofed { i: number; j: number; own: number[]; held?: Held[]; gone?: boolean; roof?: Roof | null }
const head = "attribute vec4 face; attribute vec4 kind; attribute vec2 mid; varying vec4 vFace; varying vec4 vKind; varying vec2 vAt; varying float vDream;", body = `
vDream = dreamAt(mid); vFace = face; vKind = kind; vAt = vec2(position.x, -position.z); float rose = risen(mid, kind.w, 0.0, 1.1), up = nearBy(mid);
transformed.y = position.y + mix(face.z, low(face.z), vDream) * up + face.w * vDream * rose; if (vDream < 0.02 || up <= 0.0) transformed = vec3(0.0, -900.0, 0.0);`;
export const roofSkin = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), "pitched", head, body, `varying vec4 vFace; varying vec4 vKind; varying vec2 vAt; varying float vDream; ${WOOD}
vec3 shakes(float k) { return k < 0.5 ? vec3(0.35, 0.215, 0.125) : k < 1.5 ? vec3(0.40, 0.33, 0.25) : k < 2.5 ? vec3(0.20, 0.155, 0.125) : vec3(0.41, 0.275, 0.155); }`, {
  color_fragment: `float slotR = vKind.y, seedR = vKind.x, roughR = 0.9; vec2 qR = vFace.xy; float pxR = max(fwidth(qR.x), fwidth(qR.y)), fineR = 1.0 - smoothstep(0.03, 0.12, pxR), midR = 1.0 - smoothstep(0.12, 0.5, pxR); vec3 c;
if (slotR < 0.5) {
  float row = floor(qR.y / 0.24), upR = fract(qR.y / 0.24), alongR = qR.x / (0.13 + 0.07 * hash1(row * 1.7 + 3.0)) + hash1(row + floor(seedR)) * 7.0, one = hash2(vec2(floor(alongR), row) + floor(seedR)), edgeR = 1.0 - box1(0.05, 0.95, fract(alongR), pxR / 0.21);
  c = shakes(vKind.z) * (0.80 + 0.40 * mix(0.5, one, midR)) * (0.90 + 0.2 * fbm(vAt * 0.35)); c *= 1.0 - 0.26 * fineR * edgeR - 0.40 * midR * (1.0 - smoothstep(0.0, 0.10 + 0.16 * hash2(vec2(floor(alongR), row + 5.0)), upR)); c *= 0.94 + 0.12 * upR; c *= 0.92 + 0.16 * noise2(vec2(qR.x * 26.0, qR.y * 2.0)) * fineR;
  float mossR = smoothstep(0.60, 0.80, fbm(vAt * 0.55 + seedR)) * smoothstep(0.2, -0.5, dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 0.3, 1.0, 0.0)).xyz)) - 0.4); c = mix(c, vec3(0.13, 0.17, 0.05), 0.55 * mossR);
} else if (slotR < 1.5) {
  float g1 = fbm(vAt * 0.7 + seedR), g2 = noise2(vAt * 6.0); c = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), g1 * 0.7 + g2 * 0.4); c = mix(c, vec3(0.55, 0.36, 0.42), step(0.86, g2) * step(0.5, g1));
} else if (slotR < 3.5) {
  float grainR = noise2(vec2(qR.x * 14.0, qR.y * 1.3) + seedR); if (slotR > 2.5) grainR = noise2(vec2(qR.x * 1.3, qR.y * 14.0) + seedR); c = (vKind.z > 8.5 ? vec3(0.10, 0.10, 0.11) : wood1(vKind.z)) * (0.72 + 0.4 * grainR);
  if (slotR < 2.5) c *= 1.0 - 0.45 * fineR * (1.0 - box1(0.06, 0.94, fract(qR.x / 0.18), pxR / 0.18)); else c *= 1.12;
} else {
  vec2 cellR = fract(qR), smallR = fract(qR * vec2(6.0, 10.0)); float pR = max(fwidth(qR.x), fwidth(qR.y)), rimR = 1.0 - box1(0.025, 0.975, cellR.x, pR) * box1(0.018, 0.982, cellR.y, pR), wireR = (1.0 - box1(0.04, 0.96, smallR.x, pR * 6.0) * box1(0.04, 0.96, smallR.y, pR * 10.0)) * (1.0 - smoothstep(0.01, 0.05, pR)); c = mix(vec3(0.016, 0.026, 0.055), vec3(0.06, 0.08, 0.12), wireR * 0.6); c = mix(c, vec3(0.20, 0.20, 0.205), rimR); roughR = mix(0.16, 0.5, rimR);
}
diffuseColor.rgb = c;`,
  roughnessmap_fragment: "roughnessFactor = roughR;",
});
const cast = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), "pitchedDepth", head, body, "", {});

const SILENT = 10_000, plans = new Map<string, Roof>(), waiting = new Map<string, { what: Ask; done: (p: Plan | null) => void }>();
let worker: Worker | null = null, count = 0, clock = 0;
const end = (key: string, p: Plan | null) => { waiting.get(key)?.done(p); waiting.delete(key); };
/** The worker plans one block after the other. If it says nothing for SILENT ms, the block it is on goes without a roof and a new worker takes the rest. */
const watch = () => {
  clearTimeout(clock);
  const [stuck] = waiting.keys();
  if (stuck === undefined) return;
  clock = window.setTimeout(() => {
    console.warn("no roofs in block", stuck, "the planner did not answer");
    worker?.terminate();
    worker = null;
    end(stuck, null);
    for (const { what } of waiting.values()) hire().postMessage(what);
    watch();
  }, SILENT);
};
const hire = (): Worker => {
  if (worker) return worker;
  worker = new Worker(new URL("./roof.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<Plan>) => { end(data.key, data); watch(); });
  worker.addEventListener("error", (e) => { console.warn("no roofs", e.message); for (const key of [...waiting.keys()]) end(key, null); watch(); });
  return worker;
};
const ask = (what: Ask) => new Promise<Plan | null>((done) => {
  waiting.set(what.key, { what, done });
  hire().postMessage(what);
  if (waiting.size === 1) watch();
});
export const roofsUp = () => count;
export const roofs = async (scene: THREE.Scene, tile: Roofed, data: Pick<Ask, "walls" | "roofs" | "links">, seed: (own: number) => number, skip: (id: number) => boolean) => {
  const key = `${tile.i},${tile.j}`, made = await ask({ key, ...data, seeds: Float64Array.from(tile.own, (_, k) => seed(k)), skip: Uint8Array.from(tile.own, (id) => (skip(id) ? 1 : 0)), styles: styles.map(({ timber, eave }) => ({ timber, eave })) });
  if (tile.gone) return;
  if (!made) { tile.roof = null; return; }
  const { at, normal, face, kind, mid, index, ...roof } = made;
  tile.roof = roof;
  plans.set(key, roof);
  count += 1;
  if (roof.links.length) tile.held?.push(...links(scene, roof.links, uni.uT.value));
  if (!index.length) return;
  for (let k = 3; k < kind.length; k += 4) kind[k] = uni.uT.value;
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [["position", at, 3], ["normal", normal, 3], ["face", face, 4], ["kind", kind, 4], ["mid", mid, 2]] as const) g.setAttribute(name, new THREE.BufferAttribute(list, n));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 40;
  const m = new THREE.Mesh(g, roofSkin);
  m.customDepthMaterial = cast;
  m.castShadow = m.receiveShadow = true;
  tile.held?.push(hold(scene, m));
};
export const forgetRoofs = (tile: Roofed) => { plans.delete(`${tile.i},${tile.j}`); };
export const roofHeight = (x: number, y: number, dream = !!me.dream): number | null => {
  const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
  let best: number | null = null;
  for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) {
    const p = plans.get(`${a},${b}`), f: Field | undefined = dream ? p?.dream : p?.today, z = f ? heightIn(f, x, y) : null;
    if (z !== null && (best === null || z > best)) best = z;
  }
  return best;
};
