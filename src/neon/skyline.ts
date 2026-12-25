import * as THREE from "three";
import { patch } from "../core";
import { AIR } from "./shader";
import { bridgesOf, type Piece, stackOf, type Tower } from "./stack";
import towers from "./towers.json";

/** An upright block with eight sides: the corners are cut by as many metres as an instance says. */
const block = () => {
  const at: number[] = [], inward: number[] = [], out: number[] = [], index: number[] = [], ring = [[1, -1, 0, 1], [1, 1, 0, -1], [1, 1, -1, 0], [-1, 1, 1, 0], [-1, 1, 0, -1], [-1, -1, 0, 1], [-1, -1, 1, 0], [1, -1, -1, 0]], ways = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  const put = ([a, b, c, d]: number[], up: number, [nx, ny]: number[], nz: number) => { at.push(a * 0.5, up, b * 0.5); inward.push(c, d); out.push(nx, nz, ny); };
  ring.forEach((p, k) => { const q = ring[(k + 1) % 8], o = at.length / 3; put(p, 0, ways[k], 0); put(q, 0, ways[k], 0); put(q, 1, ways[k], 0); put(p, 1, ways[k], 0); index.push(o, o + 2, o + 1, o, o + 3, o + 2); });
  for (const up of [0, 1]) { const o = at.length / 3; ring.forEach((p) => { put(p, up, [0, 0], up ? 1 : -1); }); for (let k = 1; k < 7; k += 1) index.push(...(up ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1])); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute("inward", new THREE.Float32BufferAttribute(inward, 2));
  g.setIndex(index);
  return g;
};
const head = "attribute vec2 inward; attribute vec4 spot; attribute vec4 size; attribute vec4 kind; varying vec4 vKind; varying vec2 vWall; varying vec3 vOut; varying vec3 vAir; varying float vHigh;";
const body = `vec2 flatT = position.xz * size.xy + inward * size.w, wayT = vec2(cos(spot.w), sin(spot.w));
vec3 outT = vec3(normal.x * wayT.x - normal.z * wayT.y, normal.y, -(normal.x * wayT.y + normal.z * wayT.x));
float growT = uNeon.x * uNeon.x * (3.0 - 2.0 * uNeon.x), upT = spot.z + position.y * size.z; upT = uStreet + (upT - uStreet) * growT;
transformed = vec3(spot.x + flatT.x * wayT.x - flatT.y * wayT.y, upT, -(spot.y + flatT.x * wayT.y + flatT.y * wayT.x));
vKind = kind; vWall = vec2(dot(flatT, vec2(-normal.z, normal.x)) + 400.0, position.y * size.z); vOut = outT; vAir = transformed; vHigh = size.z; vNormal = normalize(normalMatrix * outT);
if (uNeon.x < 0.004) transformed = vec3(0.0, -900.0, 0.0);`;
const front = `
if (vKind.y > 4.5) { diffuseColor.rgb = vec3(0.0); totalEmissiveRadiance = vec3(1.6, 0.05, 0.03) * smoothstep(0.1, 0.6, sin(uT * 1.7 + vKind.x * 40.0)); }
else if (vKind.y > 3.5) { diffuseColor.rgb = vec3(0.02); totalEmissiveRadiance = mix(vec3(1.0, 0.50, 0.16), vec3(0.25, 0.95, 0.90), step(0.72, vKind.x)) * 0.85 * step(abs(vOut.y), 0.5); }
else {
  float ribT = 0.5 + 0.5 * step(0.5, fract(vWall.x / 7.2)); diffuseColor.rgb = mix(vec3(0.020, 0.027, 0.030), vec3(0.042, 0.046, 0.046), vKind.w) * mix(1.0, ribT, 0.35);
  if (vKind.y < 2.5 && abs(vOut.y) < 0.5) {
    vec2 cellT = vWall / (vKind.y < 0.5 ? vec2(2.3, 3.2) : vKind.y < 1.5 ? vec2(7.0, 3.2) : vec2(1.9, 6.4)), pxT = max(fwidth(cellT), vec2(1e-4)), midT = fract(cellT) - 0.5, gapT = vKind.y < 0.5 ? vec2(0.31, 0.27) : vKind.y < 1.5 ? vec2(0.47, 0.20) : vec2(0.27, 0.44);
    vec2 inT = clamp((gapT - abs(midT)) / pxT + 0.5, 0.0, 1.0) ; float farT = smoothstep(0.35, 0.95, max(pxT.x, pxT.y)), meanT = 4.0 * gapT.x * gapT.y;
    vec2 idT = floor(cellT), bigT = floor(cellT / vec2(5.0, 4.0)); float zoneT = snowH(bigT + vKind.x * 91.0), shareT = vKind.z * mix(0.35, 1.9, zoneT * zoneT) + 0.9 * step(0.965, snowH(vec2(idT.y, vKind.x * 57.0)));
    float oneT = snowH(idT + vKind.x * 173.0), onT = step(oneT, shareT) * (0.45 + 0.9 * snowH(idT.yx + 7.7)), dimT = clamp(shareT, 0.0, 1.0) * 0.8 * (0.6 + 0.8 * snowH(bigT.yx + vKind.x));
    float coldT = step(0.90, snowH(idT * 1.7 + vKind.x * 31.0)) * step(0.6, zoneT); vec3 warmT = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.66, 0.32), snowH(idT + 3.1));
    vec3 litT = mix(mix(warmT, vec3(0.42, 0.92, 0.95), coldT) * onT * inT.x * inT.y, vec3(1.0, 0.52, 0.19) * dimT * meanT, farT);
    totalEmissiveRadiance = litT * 1.15 * mix(0.25, 1.0, uNeon.x);
  }
  float edgeT = vHigh - vWall.y; if (vKind.y < 2.5 && vKind.x > 0.78) totalEmissiveRadiance += vec3(0.20, 0.85, 0.80) * smoothstep(0.9, 0.5, edgeT) * step(abs(vOut.y), 0.5) * 0.9;
}`;
export const skyline = (): THREE.Mesh => {
  const all = (towers as Tower[]).flatMap(stackOf), pieces: Piece[] = [...all, ...bridgesOf(towers as Tower[])], g = block(), many = (of: (p: Piece) => number[]) => new THREE.InstancedBufferAttribute(Float32Array.from(pieces.flatMap(of)), 4);
  g.setAttribute("spot", many((p) => [p.x, p.y, p.z, p.turn]));
  g.setAttribute("size", many((p) => [p.w, p.d, p.h, p.cut]));
  g.setAttribute("kind", many((p) => [p.seed, p.front, p.lit, p.tone]));
  g.instanceCount = pieces.length;
  const material = patch(new THREE.MeshLambertMaterial({ fog: false }), "neon-tower", `${head} uniform float uStreet;`, body, `${head.replaceAll(/attribute [^;]+;/g, "")}\n${AIR}`, { emissivemap_fragment: front, opaque_fragment: "gl_FragColor.rgb = neonAir(gl_FragColor.rgb, vAir);" }, { uStreet: { value: 62 } }), mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.name = "skyline";
  return mesh;
};
