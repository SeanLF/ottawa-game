// @ts-nocheck
import * as THREE from "three";
import { facade } from "./facade.glsl.js";
import { lift, lots, mesh, patch, rise, uni } from "./core";

export const wallMaterial = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), "wall", rise, lift, `varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec2 vFoot; ${facade}`, {
  color_fragment: `float seed = vWho.x; vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outV = normalize(vNormal), alongV = cross(upV, outV), eyeV = -normalize(vViewPosition); Skin kA = today(vHow.xw, vHow.y, vHow.z, seed, floor(fract(vWho.y + 0.001) * 10.0 + 0.5), vec3(dot(eyeV, alongV), dot(eyeV, upV), dot(eyeV, outV))), kB = timber(vHow.xw, vHow.y, vHow.z, seed, 0.0);
float edge = smoothstep(0.0, 0.25, vDream * 1.25 - noise2(vHow.xw * 0.6 + seed)); diffuseColor.rgb = mix(kA.col, kB.col, edge);`,
  roughnessmap_fragment: "roughnessFactor = mix(kA.rough, kB.rough, edge);",
  emissivemap_fragment: "totalEmissiveRadiance = mix(kA.glow, kB.glow, edge);",
});
export const wallDepth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), "wallDepth", rise, lift, "", {});
const roofLook = (key, more, real) => patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), key, rise + "varying vec2 vAt;", lift + "vAt = vec2(position.x, -position.z);", "varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec2 vAt;" + (real ? "uniform sampler2D air; uniform float haveAir; uniform vec2 corner;" : ""), {
  color_fragment: `vec3 tar = vec3(0.24, 0.235, 0.23) * (0.8 + 0.35 * noise2(vAt * 0.5)); ${real ? "vec2 au = (vAt - corner) / 128.0, inside1 = step(0.004, au) * step(au, vec2(0.996)); vec3 photo1 = pow(texture2D(air, au).rgb, vec3(0.85)) * 0.72; tar = mix(tar, photo1, haveAir * inside1.x * inside1.y * (1.0 - smoothstep(22.0, 40.0, vHow.w)));" : ""} float g1 = fbm(vAt * 0.7 + vWho.x), g2 = noise2(vAt * 6.0);
vec3 meadow = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), g1 * 0.7 + g2 * 0.4); meadow = mix(meadow, vec3(0.55, 0.36, 0.42), step(0.86, g2) * step(0.5, g1));
float a1 = vWho.x * 6.28, c1 = cos(a1), s1 = sin(a1); vec2 q1 = mat2(c1, -s1, s1, c1) * vAt; vec2 p1 = fract(q1 / vec2(2.0, 1.15)); float sunny = step(0.62, noise2(floor(q1 / 9.0) + vWho.x)) * step(0.04, p1.x) * step(p1.y, 0.8);
meadow = mix(meadow, vec3(0.02, 0.035, 0.07), sunny); diffuseColor.rgb = mix(tar, meadow, smoothstep(0.2, 0.7, vDream));`,
  roughnessmap_fragment: "roughnessFactor = mix(0.95, 0.12, sunny * vDream);",
}, more);
export const roofMaterial = roofLook("roof", {}, false);
export const roofOf = (tile) => roofLook("roofAir", { air: tile.air, haveAir: tile.haveAir, corner: { value: new THREE.Vector2(tile.i * 128, tile.j * 128) } }, true);

export const beam = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }), "beam", rise + "varying vec3 vP;", lift + "vP = position;", "varying vec4 vHow; varying vec4 vWho; varying float vDream; varying vec3 vP;", {
  color_fragment: `if (vWho.y > 1.5 && vDream < 0.02) discard; float gr = noise2(vHow.xw * vec2(0.9, 16.0) + vWho.x) * 0.7 + noise2(vHow.xw * vec2(3.0, 40.0)) * 0.3; vec3 deckd = mix(vec3(0.42, 0.40, 0.37), vec3(0.45, 0.28, 0.14) * (0.75 + 0.45 * gr), vDream); diffuseColor.rgb = deckd;`,
});
export const shell = () => ({ at: [], how: [], who: [], mid: [], normal: [], index: [] });
export const quad = (g, p, how, who, mid, n) => {
  const o = g.at.length / 3;
  for (let k = 0; k < 4; k += 1) { g.at.push(...p[k]); g.how.push(...how[k]); g.who.push(...who); g.mid.push(...mid); g.normal.push(...n); }
  g.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
export const house = (skin, roof, wood, { x, y, base, ax, ay, long, deep, tall, seed, born, gable = 0, eaves = 0.7 }) => {
  const who = [seed, 2, born, 0], mid = [x, y], bx = -ay, by = ax, at = (u, v) => [x + ax * u + bx * v, y + ay * u + by * v], L = long / 2, D = deep / 2;
  for (const [u0, v0, u1, v1] of [[-L, -D, L, -D], [L, -D, L, D], [L, D, -L, D], [-L, D, -L, -D]]) {
    const a = at(u0, v0), b = at(u1, v1), w = Math.hypot(u1 - u0, v1 - v0), nx = (b[1] - a[1]) / w, ny = -(b[0] - a[0]) / w;
    quad(skin, [[a[0], base, -a[1]], [b[0], base, -b[1]], [b[0], base, -b[1]], [a[0], base, -a[1]]], [[0, w, tall, 0], [w, w, tall, 0], [w, w, tall, tall], [0, w, tall, tall]], who, mid, [nx, 0, -ny]);
    if (gable && Math.abs(u1 - u0) < 0.01) {
      const m = at(u0, 0), o = skin.at.length / 3;
      for (const [q, s, z] of [[a, 0, tall], [b, w, tall], [m, w / 2, tall + gable]]) { skin.at.push(q[0], base, -q[1]); skin.how.push(s, w, tall + gable, z); skin.who.push(...who); skin.mid.push(...mid); skin.normal.push(nx, 0, -ny); }
      skin.index.push(o, o + 1, o + 2);
    }
  }
  const E = L + eaves, V = D + eaves, drop = gable ? eaves * gable / D : 0, h = (z) => [0, 1, z, z];
  const plane = (g, pts, z, n) => quad(g, pts.map(([u, v]) => { const q = at(u, v); return [q[0], base, -q[1]]; }), z.map(h), who, mid, n);
  if (gable) for (const s of [-1, 1]) {
    const k = Math.hypot(D, gable), n = [bx * s * gable / k, D / k, -by * s * gable / k];
    plane(roof, [[-E, s * V], [E, s * V], [E, 0], [-E, 0]], [tall - drop, tall - drop, tall + gable, tall + gable], n);
    plane(wood, [[-E, s * V], [E, s * V], [E, s * V], [-E, s * V]], [tall - drop - 0.28, tall - drop - 0.28, tall - drop, tall - drop], [bx * s, 0, -by * s]);
  } else {
    plane(roof, [[-L, -D], [L, -D], [L, D], [-L, D]], [tall, tall, tall, tall], [0, 1, 0]);
  }
};
export const finish = (group, g, material, depth) => {
  if (!g.index.length) return;
  const m = mesh(g.at, g.index, { how: [g.how, 4], who: [g.who, 4], mid: [g.mid, 2], foot: [g.mid.map(() => 0), 2], normal: [g.normal, 3] }, material, depth, true);
  m.geometry.boundingSphere.radius += 20;
  group.add(m);
};
export const bar = (g, a, b, w, t, who, mid) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(w / 2), up = new THREE.Vector3().crossVectors(side, d).normalize().multiplyScalar(t / 2 * (new THREE.Vector3().crossVectors(side, d).y < 0 ? -1 : 1)), len = d.length();
  if (side.lengthSq() < 1e-6) side.set(w / 2, 0, 0), up.set(0, 0, t / 2);
  const c = (P, s, u) => { const q = P.clone().addScaledVector(side, s).addScaledVector(up, u); return [q.x, q.y, q.z]; };
  for (const [s0, u0, s1, u1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) {
    const n = side.clone().normalize().multiplyScalar(s0 + s1).add(up.clone().normalize().multiplyScalar(u0 + u1)).normalize();
    quad(g, [c(A, s0, u0), c(B, s0, u0), c(B, s1, u1), c(A, s1, u1)], [[0, len, 0, 0], [len, len, 0, 0], [len, len, 0, -0.3], [0, len, 0, -0.3]], who, mid, n.toArray());
  }
};
export const decks = [];
export const span = (scene, b, order) => {
  const P = b.line, skin = shell(), roof = shell(), wood = shell(), group = new THREE.Group(), born = uni.uT.value + 0.3, W = b.wide / 2, far = [0], r = lots(order * 977 + 131);
  for (let k = 1; k < P.length; k += 1) far.push(far[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const total = far.at(-1);
  const spot = (d) => { let k = far.findIndex((f) => f >= d); k = Math.max(1, k < 0 ? P.length - 1 : k); const t = (d - far[k - 1]) / (far[k] - far[k - 1] || 1), l = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) || 1; return { x: P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, y: P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t, z: P[k - 1][2] + (P[k][2] - P[k - 1][2]) * t, low: P[k - 1][3] + (P[k][3] - P[k - 1][3]) * t, ax: (P[k][0] - P[k - 1][0]) / l, ay: (P[k][1] - P[k - 1][1]) / l }; };
  for (let d = 0; d < total - 0.1; d += 4) {
    const a = spot(d), c = spot(Math.min(total, d + 4)), who = [order, 0, born, 0], mid = [a.x, a.y];
    const e = (q, s, z) => [q.x - q.ay * s, z, -(q.y + q.ax * s)];
    quad(wood, [e(a, -W, a.z + 0.06), e(c, -W, c.z + 0.06), e(c, W, c.z + 0.06), e(a, W, a.z + 0.06)], [[d, 4, 0, -0.1], [d + 4, 4, 0, -0.1], [d + 4, 4, 0, -0.1], [d, 4, 0, -0.1]].map((h) => [h[0], h[1], 0, 0]), who, mid, [0, 1, 0]);
    quad(wood, [e(a, -W, a.z - 1.1), e(c, -W, c.z - 1.1), e(c, W, c.z - 1.1), e(a, W, a.z - 1.1)], [[d, 4, 0, 0], [d + 4, 4, 0, 0], [d + 4, 4, 0, 0], [d, 4, 0, 0]], who, mid, [0, -1, 0]);
    for (const s of [-1, 1]) quad(wood, [e(a, s * W, a.z - 1.1), e(c, s * W, c.z - 1.1), e(c, s * W, c.z + 0.3), e(a, s * W, a.z + 0.3)], [[d, 4, 0, 0], [d + 4, 4, 0, 0], [d + 4, 4, 0, 0], [d, 4, 0, 0]], who, mid, [-a.ay * s, 0, -a.ax * s]);
  }
  const bays = Math.max(1, Math.round(total / 46)), bay = total / bays;
  for (let k = 0; k < bays; k += 1) for (const s of [-0.82, 0, 0.82]) {
    let last = null;
    for (let q = 0; q <= 14; q += 1) {
      const p = spot(Math.min(total, (k + q / 14) * bay)), room = p.z - 1.4 - p.low, z = p.low + room * (1 - Math.pow(Math.abs(q / 7 - 1), 2.2)) - (room < 1 ? 1 : 0), now = [p.x - p.ay * s * W, z, -(p.y + p.ax * s * W)], who = [order, 0, born, 0], mid = [p.x, p.y];
      if (last && room > 1.5) bar(wood, last, now, 0.7, 0.9, who, mid);
      if (q % 2 === 0 && room > 2 && p.z - 1.3 - z > 0.8) bar(wood, now, [now[0] + 0.01, p.z - 1.1, now[2]], 0.32, 0.32, who, mid);
      last = now;
    }
  }
  if (W > 6) for (const s of [-1, 1]) {
    let d = 7 + r() * 8;
    while (d < total - 14) {
      const long = 7 + r() * 9, p = spot(d + long / 2), hall = r() < 0.12, tall = hall ? 13.5 : [7.3, 7.3, 10.6, 4.1][Math.floor(r() * 4)], deep = 6.2;
      house(skin, roof, wood, { x: p.x - p.ay * s * (W - deep / 2 + 1.2), y: p.y + p.ax * s * (W - deep / 2 + 1.2), base: p.z + 0.06, ax: p.ax, ay: p.ay, long, deep, tall, seed: r() * 97, born, gable: 1.8 + r() * 1.6 });
      d += long + (r() < 0.28 ? 6 + r() * 9 : 0.4);
    }
  }
  finish(group, skin, wallMaterial, wallDepth);
  finish(group, roof, roofMaterial, wallDepth);
  finish(group, wood, beam, wallDepth);
  scene.add(group);
  decks.push({ P, W, name: b.name, box: [Math.min(...P.map((p) => p[0])) - W, Math.min(...P.map((p) => p[1])) - W, Math.max(...P.map((p) => p[0])) + W, Math.max(...P.map((p) => p[1])) + W] });
};
export const deckAt = (x, y) => {
  for (const d of decks) {
    if (x < d.box[0] || y < d.box[1] || x > d.box[2] || y > d.box[3]) continue;
    for (let k = 1; k < d.P.length; k += 1) {
      const [ax, ay, az] = d.P[k - 1], [bx, by, bz] = d.P[k], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < d.W - 0.3) return az + (bz - az) * t + 0.06;
    }
  }
  return null;
};