import * as THREE from "three";
import { patch, sunWay } from "../core/core";
import { AIR } from "./shader";
import { bridgesOf, type Piece, stackOf, type Tower } from "./stack";
import towers from "./towers.json";

/** An upright block with eight sides: the corners are cut by as many metres as an instance says. */
const block = () => {
  const at: number[] = [],
    inward: number[] = [],
    out: number[] = [],
    index: number[] = [],
    ring = [
      [1, -1, 0, 1],
      [1, 1, 0, -1],
      [1, 1, -1, 0],
      [-1, 1, 1, 0],
      [-1, 1, 0, -1],
      [-1, -1, 0, 1],
      [-1, -1, 1, 0],
      [1, -1, -1, 0],
    ],
    ways = [
      [1, 0],
      [0.7071, 0.7071],
      [0, 1],
      [-0.7071, 0.7071],
      [-1, 0],
      [-0.7071, -0.7071],
      [0, -1],
      [0.7071, -0.7071],
    ];
  const put = ([a, b, c, d]: number[], up: number, [nx, ny]: number[], nz: number) => {
    at.push(a * 0.5, up, b * 0.5);
    inward.push(c, d);
    out.push(nx, nz, ny);
  };
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % 8],
      o = at.length / 3;
    put(p, 0, ways[k], 0);
    put(q, 0, ways[k], 0);
    put(q, 1, ways[k], 0);
    put(p, 1, ways[k], 0);
    index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  });
  for (const up of [0, 1]) {
    const o = at.length / 3;
    ring.forEach((p) => {
      put(p, up, [0, 0], up ? 1 : -1);
    });
    for (let k = 1; k < 7; k += 1) index.push(...(up ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1]));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute("inward", new THREE.Float32BufferAttribute(inward, 2));
  g.setIndex(index);
  return g;
};
const head =
  "attribute vec2 inward; attribute vec4 spot; attribute vec4 anchors; attribute vec4 size; attribute vec4 kind; varying vec4 vKind; varying vec2 vWall; varying vec3 vOut; varying vec3 vAir; varying float vHigh;";
const body = `vec2 flatT = position.xz * size.xy + inward * size.w, wayT = vec2(cos(spot.w), sin(spot.w));
vec3 outT = vec3(normal.x * wayT.x - normal.z * wayT.y, normal.y, -(normal.x * wayT.y + normal.z * wayT.x));
float strengthT = min(neonHere(anchors.xy).w, neonHere(anchors.zw).w), growT = strengthT * strengthT * (3.0 - 2.0 * strengthT), upT = spot.z + position.y * size.z; upT = uStreet + (upT - uStreet) * growT;
transformed = vec3(spot.x + flatT.x * wayT.x - flatT.y * wayT.y, upT, -(spot.y + flatT.x * wayT.y + flatT.y * wayT.x));
vKind = kind; vWall = abs(normal.y) > 0.5 ? flatT : vec2(dot(flatT, vec2(-normal.z, normal.x)) + 400.0, position.y * size.z); vOut = outT; vAir = transformed; vHigh = size.z;
if (strengthT < 0.004) transformed = vec3(0.0, -900.0, 0.0);`;
/** Lit windows on a wall, in metres along and up it: near ones one by one, far ones as a mean, so nothing glitters. */
export const PANES = `
vec3 neonPanes(vec2 wall, float own, float kind, float lit) {
  vec2 cell = wall / (kind < 0.5 ? vec2(2.3, 3.2) : kind < 1.5 ? vec2(7.0, 3.2) : vec2(1.9, 6.4)), px = max(fwidth(cell), vec2(1e-4)), mid = fract(cell) - 0.5, gap = kind < 0.5 ? vec2(0.31, 0.27) : kind < 1.5 ? vec2(0.47, 0.20) : vec2(0.27, 0.44);
  vec2 cover = clamp((gap - abs(mid)) / px + 0.5, 0.0, 1.0), id = floor(cell), big = floor(cell / vec2(5.0, 4.0)); float far = smoothstep(0.35, 0.95, max(px.x, px.y)), mean = 4.0 * gap.x * gap.y;
  float zone = snowH(big + own * 91.0), share = lit * mix(0.35, 1.9, zone * zone) + 0.9 * step(0.965, snowH(vec2(id.y, own * 57.0)));
  float on = step(snowH(id + own * 173.0), share) * (0.45 + 0.9 * snowH(id.yx + 7.7)), dim = clamp(share, 0.0, 1.0) * 0.8 * (0.6 + 0.8 * snowH(big.yx + own)), cold = step(0.90, snowH(id * 1.7 + own * 31.0)) * step(0.6, zone);
  vec3 warm = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.66, 0.32), snowH(id + 3.1));
  return mix(mix(warm, vec3(0.42, 0.92, 0.95), cold) * on * cover.x * cover.y, vec3(1.0, 0.52, 0.19) * dim * mean, far) * 1.15;
}`;
const front = `
float sideT = step(abs(vOut.y), 0.5), spanT = step(5.5, vKind.y), frontT = mix(vKind.y, 1.0, spanT), barsT = vWall.x / 3.0, thinT = max(fwidth(barsT), 1e-4);
if (frontT > 4.5) diffuseColor.rgb = vec3(1.6, 0.05, 0.03) * smoothstep(0.1, 0.6, sin(uT * 1.7 + vKind.x * 40.0));
else if (frontT > 3.5) diffuseColor.rgb = mix(vec3(1.0, 0.50, 0.16), vec3(0.25, 0.95, 0.90), step(0.72, vKind.x)) * 0.85 * sideT;
else {
  float ribT = 0.5 + 0.5 * step(0.5, fract(vWall.x / 7.2) + 1.0 - sideT), dayT = 1.0 - uNight; vec3 wallT = mix(vec3(0.050, 0.068, 0.075), vec3(0.105, 0.115, 0.115), vKind.w) * mix(1.0, ribT, 0.35);
  diffuseColor.rgb = wallT * (mix(vec3(0.030, 0.085, 0.100), vec3(0.75, 0.85, 0.95), dayT) * (0.75 + 0.35 * vOut.y) + vec3(1.0, 0.95, 0.85) * 2.2 * dayT * max(dot(vOut, uSun), 0.0));
  if (spanT > 0.5 && vOut.y < -0.5) diffuseColor.rgb += mix(vec3(1.0, 0.50, 0.16), vec3(0.25, 0.95, 0.90), step(0.5, vKind.x)) * (0.10 + 1.6 * mix(clamp((0.07 - abs(fract(barsT) - 0.5)) / thinT + 0.5, 0.0, 1.0), 0.14, smoothstep(0.3, 0.9, thinT)) * (0.35 + 0.65 * pow(fract(vWall.x / 60.0 - uT * 0.10 + vKind.x), 3.0)));
  if (frontT < 2.5) diffuseColor.rgb += (neonPanes(vWall, vKind.x, frontT, vKind.z) * mix(1.0, 0.25, dayT) + vec3(0.18, 0.76, 0.72) * smoothstep(0.9, 0.5, vHigh - vWall.y) * step(0.78, vKind.x)) * sideT;
}
diffuseColor.rgb = neonAir(diffuseColor.rgb, vAir) + frontLight(vec2(vAir.x, -vAir.z));`;
/** Every block of the towers and their bridges: what is drawn, and what stops him in the air. */
export const piecesOf = (): Piece[] => [...(towers as Tower[]).flatMap(stackOf), ...bridgesOf(towers as Tower[])];
/** The towers of the city, and the same once more for the wet ground: one draw call each. */
export const skyline = (pieces: readonly Piece[]): [seen: THREE.Mesh, mirrored: THREE.Mesh] => {
  const g = block(),
    many = (of: (p: Piece) => number[]) => new THREE.InstancedBufferAttribute(Float32Array.from(pieces.flatMap(of)), 4);
  g.setAttribute(
    "spot",
    many((p) => [p.x, p.y, p.z, p.turn]),
  );
  g.setAttribute(
    "anchors",
    many((p) => p.anchors),
  );
  g.setAttribute(
    "size",
    many((p) => [p.w, p.d, p.h, p.cut]),
  );
  g.setAttribute(
    "kind",
    many((p) => [p.seed, p.front, p.lit, p.tone]),
  );
  g.instanceCount = pieces.length;
  const make = (): THREE.Mesh => {
    const m = new THREE.Mesh(
      g,
      patch(
        new THREE.MeshBasicMaterial({ fog: false }),
        "neon-tower",
        `${head} uniform float uStreet;`,
        body,
        `${head.replaceAll(/attribute [^;]+;/g, "")} uniform vec3 uSun;\n${AIR}\n${PANES}`,
        { color_fragment: front },
        { uStreet: { value: 62 }, uSun: { value: sunWay } },
      ),
    );
    m.frustumCulled = false;
    m.name = "skyline";
    return m;
  };
  return [make(), make()];
};
