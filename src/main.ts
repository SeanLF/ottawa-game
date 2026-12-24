// @ts-nocheck
import * as THREE from "three";
import { listen } from "./news";
import { farFrom, worth } from "./reach";
import { around, clearOf, offBoxes, offPosts } from "./room";
import { drain, lifts, ask, blank, CELL, floats, FORGET, HALF, image, me, mesh, name, patch, REACH, still, sunWay, uni, fresh } from "./core";
import { bar, beam, finish, house, quad, roofMaterial, roofOf, shell, wallDepth, wallMaterial } from "./buildings";
import { chrome } from "./chrome";
import { cursor } from "./cursor";
import { gather, redo, release } from "./batch";
import { deck, deckAt } from "./decks";
import { faces } from "./faces";
import { folk } from "./folk";
import { signs } from "./signs";
import { slush, streets } from "./slush";
import { water } from "./water";
import { report } from "./report";
import { begin, judge } from "./sharp";
import { input } from "./controls";
import { inside } from "./inside";
import { fingers } from "./fingers";
import { landing, beside, roomy } from "./landing";
import { landmarks } from "./landmarks";
import { showFronts } from "./design/fronts";
import { forest, plants, showPlants } from "./plants";
import { sky } from "./sky";
import { light, seasons } from "./light";
import { AIM, uNight, uSeason } from "./season";
import { snowfall } from "./snowfall";
import { stats } from "./stats";
import { traffic } from "./traffic";
import { world } from "./world";
import { showStreet, street as furnish } from "./street";

const canvas = document.querySelector("#view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
const most = Math.min(devicePixelRatio, 2);
let eyes = begin(most), sharp = eyes.now;
renderer.setPixelRatio(sharp);
const camera = new THREE.PerspectiveCamera(68, 1, 0.12, 2600);
const scene = new THREE.Scene();
const { sun, apply, reflect, tick } = sky(renderer, scene), weather = snowfall(scene);
let glow = light(world.get().season, world.get().hour), melt = [...AIM[world.get().season]], mirrored = -1e9, settled = false, lit = "";
const shift = (dt, now) => {
  const { season, hour } = world.get(), aim = light(season, hour), k = still ? 1 : 1 - Math.exp(-dt * 2.6), to = AIM[season];
  if (settled && lit === `${season} ${hour}`) return;
  let gap = 0;
  const ease = (a, b) => { gap = Math.max(gap, Math.abs(b - a)); return a + (b - a) * k; };
  melt = melt.map((v, i) => ease(v, to[i]));
  glow = Object.fromEntries(Object.entries(aim).map(([n, v]) => [n, Array.isArray(v) ? v.map((q, i) => ease(glow[n][i], q)) : ease(glow[n], v)]));
  const l = Math.hypot(...glow.way) || 1;
  glow.way = glow.way.map((v) => v / l);
  [uSeason.value.x, uSeason.value.y, uSeason.value.z, uSeason.value.w] = melt;
  uNight.value = glow.night;
  apply(glow, melt[0] * 0.8);
  settled = gap < 0.004;
  lit = `${season} ${hour}`;
  if (settled || now - mirrored > 300) { mirrored = now; reflect(); }
};
const groundMaterial = (tile, mask, drive) => patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), "ground", "varying vec2 vAt; varying vec2 vUv1; uniform vec2 corner;", "vAt = vec2(position.x, -position.z); vUv1 = (vAt - corner) / 128.0;", "varying vec2 vAt; varying vec2 vUv1; uniform sampler2D air; uniform sampler2D mask; uniform sampler2D drive; uniform float haveAir;" + slush, {
  color_fragment: `
vec3 m = texture2D(mask, vUv1).rgb; if (m.b > 0.512) discard; float wob = (fbm(vAt * 0.45) - 0.5) * 0.9, way1 = (m.r - 0.502) * 15.94 + wob * 0.35, apron = (m.g - 0.502) * 15.94 + wob, wetd = (m.b - 0.502) * 15.94, wet = smoothstep(-0.12, 0.12, wetd + wob * 0.4), dr = dreamAt(vAt);
vec3 real = mix(vec3(0.16), texture2D(air, vUv1).rgb, haveAir); float green = smoothstep(0.004, 0.03, real.g - max(real.r, real.b) * 0.99); float grey = dot(real, vec3(0.35, 0.45, 0.2)); real = mix(real, grey * vec3(1.03, 1.0, 0.95), 0.75 * (1.0 - green)); real = pow(real, vec3(0.72)) * 0.78 * vec3(1.10, 1.0, 0.84);
vec3 calm = texture2D(air, vUv1, 4.5).rgb; float close = 1.0 - smoothstep(18.0, 70.0, distance(vAt, uMe.xy) + uMe.z * 0.0), lane1 = (texture2D(drive, vUv1).r - 0.502) * 15.94, sod = smoothstep(-0.15, 0.15, (texture2D(drive, vUv1).g - 0.502) * 15.94 + wob * 0.3), road = smoothstep(-0.04, 0.04, lane1), rim = smoothstep(-0.20, -0.16, lane1) * (1.0 - road), walk = max(smoothstep(-0.05, 0.05, (m.g - 0.502) * 15.94), max(smoothstep(-3.4, -3.2, lane1) * (1.0 - green * 0.9), 0.85 * (1.0 - green))) * (1.0 - road); float tone = clamp(dot(calm, vec3(0.33)), 0.10, 0.5);
float grit = noise2(vAt * 34.0) * 0.5 + noise2(vAt * 90.0) * 0.5, patch1 = smoothstep(0.55, 0.58, noise2(floor(vAt * vec2(0.21, 0.34)) * 7.7)); vec3 tarmac = vec3(0.16, 0.158, 0.155) * (0.75 + tone * 0.9) * (0.82 + 0.36 * grit) * (1.0 - 0.13 * patch1); tarmac = mix(tarmac, vec3(0.62, 0.60, 0.55), 0.8 * smoothstep(0.10, 0.22, dot(texture2D(air, vUv1).rgb - calm, vec3(0.33))) * step(abs(real.r - real.b), 0.2));
vec2 pav = vAt / 1.5, pf = fract(pav); float ps = fwidth(pav.x) + 0.006, pj = 1.0 - box1(0.012, 0.988, pf.x, ps) * box1(0.012, 0.988, pf.y, ps); vec3 paving = vec3(0.34, 0.33, 0.31) * (0.70 + tone * 0.7) * (0.9 + 0.14 * hash2(floor(pav)) + 0.10 * (grit - 0.5)); paving = mix(paving, vec3(0.14), pj * 0.7); paving = mix(paving, vec3(0.40, 0.39, 0.37) * (0.85 + 0.2 * grit), rim);
green = max(green, sod); walk *= 1.0 - sod; real = mix(real, mix(vec3(0.115, 0.175, 0.055), vec3(0.20, 0.25, 0.085), fbm(vAt * 0.12)) * (0.65 + tone * 1.3), sod * 0.75); vec3 turf = real * (0.70 + 0.35 * noise2(vAt * 9.0) + 0.35 * noise2(vAt * 28.0)); real = mix(real, mix(mix(mix(real, turf, green), paving, walk), tarmac, road), close * 0.92);
vec2 sett = vAt * vec2(6.0, 4.2); sett.x += 0.5 * mod(floor(sett.y), 2.0); vec2 sf = fract(sett); float soft = fwidth(sett.x) + 0.02, near = 1.0 - smoothstep(0.15, 0.6, soft);
float joint = 1.0 - box1(0.06, 0.94, sf.x, soft) * box1(0.08, 0.92, sf.y, soft), one = hash2(floor(sett));
vec3 stone = mix(vec3(0.36, 0.29, 0.23), vec3(0.50, 0.42, 0.34), mix(0.5, one, near)) * (0.85 + 0.3 * fbm(vAt * 0.35)); stone = mix(stone, vec3(0.13, 0.15, 0.06), joint * 0.75 * near);
vec2 slabv = vAt * vec2(1.1, 1.7); slabv.x += 0.5 * mod(floor(slabv.y), 2.0); vec2 lf = fract(slabv); float ls = fwidth(slabv.x) + 0.012, lj = (1.0 - box1(0.02, 0.98, lf.x, ls) * box1(0.03, 0.97, lf.y, ls)) * (1.0 - smoothstep(0.1, 0.5, ls));
vec3 slab = mix(vec3(0.47, 0.43, 0.37), vec3(0.56, 0.52, 0.45), hash2(floor(slabv))) * (0.86 + 0.25 * fbm(vAt * 0.5)); slab = mix(slab, vec3(0.16, 0.20, 0.08), lj * 0.8);
float g1 = fbm(vAt * 0.9), g2 = noise2(vAt * 7.0), g3 = noise2(vAt * 19.0); vec3 lawn = mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), g1 * 0.55 + g2 * 0.25 + g3 * 0.25);
float way = smoothstep(-0.05, 0.05, way1), kerb = smoothstep(-0.22, -0.17, way1) * (1.0 - way);
vec3 dreamy = mix(lawn, slab, smoothstep(-0.04, 0.04, apron)); dreamy = mix(dreamy, vec3(0.55, 0.50, 0.42), kerb); dreamy = mix(dreamy, stone, way);
dreamy = mix(dreamy, vec3(0.20, 0.17, 0.11) * (0.7 + 0.6 * g2), smoothstep(-2.6, -0.3, wetd + wob * 1.5) * (1.0 - way));
vec3 land = mix(real, dreamy, smoothstep(0.1, 0.8, dr)); float leafy1 = max(green * (1.0 - road), dr * (1.0 - way)); land *= mix(vec3(1.0), mix(vec3(1.18, 0.98, 0.62), vec3(0.88, 1.10, 0.80), step(uSeason.y, uSeason.z)), leafy1 * 0.75 * max(uSeason.y, uSeason.z)); if (uSeason.y > 0.02) { vec2 lv = vAt * 5.3, li = floor(lv); float drop1 = step(0.80 - 0.16 * noise2(vAt * 0.16), hash2(li)) * (1.0 - smoothstep(0.16, 0.30, length(fract(lv) - 0.3 - 0.4 * vec2(hash2(li + 3.0), hash2(li + 7.0))))) * step(0.45, noise2(vAt * 0.11)) * uSeason.y * close; land = mix(land, mix(vec3(0.42, 0.12, 0.03), vec3(0.52, 0.33, 0.05), hash2(li + 1.7)), drop1); } float glaze = 0.95; ploughed = way * 0.45 * dr; if (uSeason.x > 0.004) { Ice ice = iceOn(vAt, tarmac, lane1); float lies = smoothstep(0.1, 0.7, uSeason.x) * (1.0 - dr), icy = smoothstep(-0.10, 0.45, lane1 + (noise2(vAt * 1.9) - 0.5) * 0.5) * lies, trod = ice.tread * (1.0 - road) * lies; land = mix(land, ice.rgb, icy); glaze = mix(glaze, ice.rough, icy); land = mix(land, mix(paving * 0.55, vec3(0.50, 0.52, 0.55), 0.55 + 0.45 * noise2(vAt * 5.0)) * (0.86 + 0.2 * grit), trod); ploughed = max(ploughed, max(icy, trod)); } vec2 wv = vAt * 0.55 + uT * vec2(0.12, 0.09); float ripple = noise2(wv) + 0.5 * noise2(wv * 2.7 - uT * 0.1);
diffuseColor.rgb = mix(land, mix(vec3(0.035, 0.075, 0.075), vec3(0.05, 0.11, 0.10), ripple), wet);`,
  roughnessmap_fragment: "roughnessFactor = mix(mix(glaze, 0.8, way * dr), 0.07, wet);",
  normal_fragment_maps: "if (wet > 0.5) { float e = 0.35; normal = normalize(normal + (viewMatrix * vec4((noise2(wv * 1.6 + vec2(e, 0)) - noise2(wv * 1.6)) * 0.35, 0.0, (noise2(wv * 1.6 + vec2(0, e)) - noise2(wv * 1.6)) * 0.35, 0.0)).xyz); }",
}, { air: tile.air, drive: { value: drive }, mask: { value: mask }, haveAir: tile.haveAir, corner: { value: new THREE.Vector2(tile.i * CELL, tile.j * CELL) } });

const decks = [], SHARED = new Set(["wall", "roof", "beam", "masonry", "water", "lane", "deck", "line"]), LEVELS = [1, 2, 4].map((k) => { const n = CELL / 2 + 1, list = []; for (let y = 0; y < n - 1; y += k) for (let x = 0; x < n - 1; x += k) { const o = y * n + x; list.push(o, o + k, o + n * k, o + k, o + n * k + k, o + n * k); } return new THREE.BufferAttribute(new Uint16Array(list), 1); });
fetch("/bridges").then((r) => r.json()).then((l) => { decks.push(...l.decks); const all = new THREE.Group(); l.decks.forEach((d) => { deck(all, d); }); for (const g of [...all.children]) { gather(scene, g, SHARED); if (g.children.length) scene.add(g); } });
const [marks, kinds] = await Promise.all([landmarks(scene, renderer), fetch("/kinds").then((r) => r.json())]);
const tiles = new Map();
const aerial = (tile, size) => {
  tile.fine = size;
  image(`/air/${tile.i}/${tile.j}`, true, size === 1024 ? 0 : size).then((t) => { const old = tile.air.value; if (tile.gone || tile.fine > size) { t.dispose(); t.image.close?.(); return; } tile.air.value = t; tile.haveAir.value = 1; if (old !== blank) old.dispose(); }, () => {});
};
const BULK = { 0: 0.22, 1: 0.55, 2: 0.4, 3: 0.35, 6: 1.6, 7: 0, 11: 0.55 };
const plant = async (i, j) => {
  const d = await (await fetch(`/tile/${i}/${j}`)).json();
  const tile = { i, j, air: { value: blank }, haveAir: { value: 0 }, group: new THREE.Group(), own: d.own, n: d.n, ground: floats(d.ground), levels: d.levels ? floats(d.levels) : null, signs: d.signs, sign: null, solid: Uint8Array.from(atob(d.solid), (c) => c.charCodeAt(0)), tops: Uint8Array.from(atob(d.tops), (c) => c.charCodeAt(0)), edges: floats(d.walls) };
  const born = uni.uT.value + 0.05, W = floats(d.walls), F = floats(d.feet), R = floats(d.roofs), T = floats(d.trees), G = tile.ground, n = d.n, x0 = i * CELL, y0 = j * CELL;
  const mids = d.own.map(() => [0, 0, 0]);
  for (let k = 0; k < W.length; k += 8) { const o = mids[W[k + 7]]; o[0] += W[k]; o[1] += W[k + 1]; o[2] += 1; }
  const seed = (b) => Math.abs(d.own[b] * 0.61803) % 1 * 97;
  const tops = d.own.map(() => 0);
  for (let k = 0; k < W.length; k += 8) tops[W[k + 7]] = Math.max(tops[W[k + 7]], W[k + 5]);
  const kindOf = (b) => { const c = kinds[d.own[b]] ?? 0, h = tops[b]; return c === 1 && h < 16 ? 1 : c === 5 && h < 45 ? 5 : h > 27 ? (c !== 6 && Math.abs(d.own[b]) % 5 < 2 ? 2 : 3) : h < 13 && c !== 6 ? 4 : 0; };
  const at = [], how = [], who = [], mid = [], foot = [], normal = [], index = [];
  for (let k = 0; k < W.length; k += 8) {
    if (marks.own.has(d.own[W[k + 7]])) continue;
    const [ax, ay, bx, by, z0, z1, base, b] = W.subarray(k, k + 8), long = Math.hypot(bx - ax, by - ay), o = at.length / 3, mm = mids[b], deep = Math.min(-3, F[k / 4] - 2);
    for (const [x, y, z, s] of [[ax, ay, z0 || deep, 0], [bx, by, z0 || deep, long], [bx, by, z1, long], [ax, ay, z1, 0]]) {
      at.push(x, base, -y);
      how.push(s, long, z1, z);
      who.push(seed(b), kindOf(b) / 10, born, b);
      mid.push(mm[0] / mm[2], mm[1] / mm[2]);
      foot.push(z0 ? -99 : F[k / 4], F[k / 4 + 1]);
      normal.push((by - ay) / long, 0, (bx - ax) / long);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  if (index.length) tile.group.add(tile.walls = mesh(at, index, { how: [how, 4], who: [who, 4], mid: [mid, 2], foot: [foot, 2], normal: [normal, 3] }, wallMaterial, wallDepth, true));
  const ra = [], rh = [], rw = [], rm = [], rn = [];
  for (let k = 0; k < R.length; k += 9) for (let q = 0; q < 3; q += 1) {
    const b = R[k + 8];
    if (marks.own.has(d.own[b])) continue;
    ra.push(R[k + q * 2], R[k + 7], -R[k + q * 2 + 1]);
    rh.push(0, 1, R[k + 6], R[k + 6]);
    rw.push(seed(b), 0, born, b);
    rm.push(mids[b][0] / mids[b][2], mids[b][1] / mids[b][2]);
    rn.push(0, 1, 0);
  }
  if (ra.length) tile.group.add(tile.roofs = mesh(ra, null, { how: [rh, 4], who: [rw, 4], mid: [rm, 2], normal: [rn, 3] }, roofOf(tile), wallDepth, true));
  const K = floats(d.links ?? ""), ls = shell(), lr = shell(), lw = shell();
  for (let k = 0; k < K.length; k += 9) {
    const [ax, ay, bx, by, wide, base, z0, z1, sd] = K.subarray(k, k + 9), long = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / long, uy = (by - ay) / long, x = (ax + bx) / 2, y = (ay + by) / 2, who = [sd, 2, born, 0], mid = [x, y];
    house(ls, lr, lw, { x, y, base: base + z0, ax: ux, ay: uy, long, deep: wide, tall: z1 - z0, seed: sd, born, gable: 1.6 + (sd % 7) / 5 });
    for (const s of [-0.42, 0.42]) {
      let last = null;
      for (let q = 0; q <= 10; q += 1) {
        const u = (q / 10 - 0.5) * long, z = base + z0 - 0.35 - 2.6 * Math.pow(Math.abs(q / 5 - 1), 2.4), now = [x + ux * u - uy * s * wide, z, -(y + uy * u + ux * s * wide)];
        if (last) bar(lw, last, now, 0.36, 0.5, who, mid);
        last = now;
      }
    }
    const c = (u, v) => [x + ux * u - uy * v, base + z0 - 0.05, -(y + uy * u + ux * v)];
    quad(lw, [c(-long / 2, -wide / 2), c(long / 2, -wide / 2), c(long / 2, wide / 2), c(-long / 2, wide / 2)], [[0, long, 0, 0], [long, long, 0, 0], [long, long, 0, 0], [0, long, 0, 0]], who, mid, [0, -1, 0]);
  }
  finish(tile.group, ls, wallMaterial, wallDepth);
  finish(tile.group, lr, roofMaterial, wallDepth);
  finish(tile.group, lw, beam, wallDepth);
  const ga = [], gi = [];
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) ga.push(x0 + x * 2, G[y * n + x], -(y0 + y * 2));
  for (let y = 0; y < n - 1; y += 1) for (let x = 0; x < n - 1; x += 1) { const o = y * n + x; gi.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
  const [maskMap, driveMap] = await Promise.all([image(d.mask, false, 0, false), image(d.drive, false, 0, false)]);
  tile.when = performance.now();
  tile.land = mesh(ga, gi, {}, groundMaterial(tile, maskMap, driveMap), null, false);
  tile.land.renderOrder = 2;
  tile.land.geometry.setIndex(LEVELS[0]);
  tile.group.add(tile.land);
  plants(tile, T, floats(d.bush ?? ""), born, G[0], maskMap.image, floats(d.sort ?? ""));
  tile.posts = [];
  for (let k = 0; k < T.length; k += 6) tile.posts.push({ x: T[k], y: T[k + 1], r: Math.min(0.45, 0.1 + T[k + 3] * 0.02), dream: T[k + 5] > 0.5 });
  { const F2 = floats(d.things ?? ""); for (let k = 0; k < F2.length; k += 7) { const r = BULK[F2[k + 3]]; if (r) tile.posts.push({ x: F2[k], y: F2[k + 1], r, dream: false }); } }
  furnish(tile, floats(d.things ?? ""), floats(d.paths ?? ""), (x, y) => {
    const u = THREE.MathUtils.clamp((x - x0) / 2, 0, n - 1.001), v = THREE.MathUtils.clamp((y - y0) / 2, 0, n - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, o = b * n + a;
    return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + n] * (1 - p) + G[o + n + 1] * p) * q;
  });
  tile.fronts = { group: null, walls: () => {
    const list = [];
    for (let k = 0; k < W.length; k += 8) {
      const [ax, ay, bx, by, from, to, base, b] = W.subarray(k, k + 8);
      if (marks.own.has(d.own[b])) continue;
      list.push({ ax, ay, bx, by, from, to, base, ground: height((ax + bx) / 2, (ay + by) / 2) ?? base, seed: seed(b) });
    }
    return list;
  } };
  water(tile.group, d);
  tile.held = gather(scene, tile.group, SHARED);
  scene.add(tile.group);
  tile.maps = [maskMap, driveMap];
  aerial(tile, 512);
  return tile;
};
const drop = (key, tile) => {
  scene.remove(tile.group);
  for (const h of tile.held) { release(h); h.from.geometry.dispose(); }
  if (tile.sign) { tile.group.remove(tile.sign); tile.sign.userData.done(); tile.sign = null; }
  tile.group.traverse((o) => { if (o.geometry && !o.isInstancedMesh && !tile.trees.includes(o)) o.geometry.dispose(); });
  tile.gone = true;
  for (const m of [tile.land, tile.roofs]) if (m) { m.material.dispose(); }
  for (const t of tile.maps) t.dispose();
  tile.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  if (tile.air.value !== blank) tile.air.value.dispose();
  tiles.delete(key);
};

const busy = new Map(), sour = new Map();
let built = 0;
const cost = (i, j) => worth(i * CELL + HALF, j * CELL + HALF, { x: me.x, y: me.y, vx, vy, look: me.look }, trip, REACH, FORGET);
const grow = () => {
  if (busy.size >= (tiles.size < 9 ? 9 : 5)) return;
  const hx = trip ? trip.x : me.x, hy = trip ? trip.y : me.y, here = [Math.floor(hx / CELL), Math.floor(hy / CELL)], edge = new Map();
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) edge.set(name(here[0] + a, here[1] + b), [here[0] + a, here[1] + b]);
  for (const t of tiles.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) edge.set(name(t.i + a, t.j + b), [t.i + a, t.j + b]);
  let best = null, least = Infinity;
  for (const [key, c] of edge) {
    if (tiles.has(key) || busy.has(key) || (sour.get(key) ?? 0) > performance.now()) continue;
    const v = cost(...c);
    if (v < least) [best, least] = [[key, c], v];
  }
  if (!best) return;
  const [key, c] = best;
  busy.set(key, 1);
  const from = performance.now();
  plant(...c).then((t) => { built = performance.now() - from; tiles.set(key, t); }, (e) => { console.warn("piece failed", key, String(e)); sour.set(key, performance.now() + 6000); }).finally(() => busy.delete(key));
  grow();
};

const tileAt = (x, y) => tiles.get(name(Math.floor(x / CELL), Math.floor(y / CELL)));
const height = (x, y) => {
  const t = tileAt(x, y);
  if (!t) return null;
  const u = (x - t.i * CELL) / 2, v = (y - t.j * CELL) / 2, a = Math.min(t.n - 2, Math.floor(u)), b = Math.min(t.n - 2, Math.floor(v)), p = u - a, q = v - b, G = t.ground, o = b * t.n + a;
  if (t.levels) { const z = t.levels[Math.round(v) * t.n + Math.round(u)]; if (z === z) return z; }
  return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + t.n] * (1 - p) + G[o + t.n + 1] * p) * q;
};
const solid = (x, y) => {
  const t = tileAt(x, y);
  if (!t) return true;
  const k = Math.floor(y - t.j * CELL) * CELL + Math.floor(x - t.i * CELL);
  return (t.solid[k >> 3] >> (7 - (k & 7))) & 1;
};

const roofAt = (x, y) => {
  const t = tileAt(x, y), h = t ? t.tops[Math.floor(y - t.j * CELL) * CELL + Math.floor(x - t.i * CELL)] : 0;
  return me.dream && h > 13.2 ? 13.2 + (h - 13.2) * 0.2 + 1 : h;
};
const above = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4) + 1; let most = 0; for (let k = 0; k <= n; k += 1) most = Math.max(most, roofAt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)); return most; };
let trip = null, roads = [];
fetch("/names").then((r) => r.json()).then((l) => { roads = l; });
const clearSpot = (x, y) => landing(solid, x, y);
const go = (x, y, land = true, more = {}) => {
  const d = Math.hypot(x - me.x, y - me.y), end = more.lift ?? (land ? 0 : me.lift), over = d < 900 ? above(me.x, me.y, x, y) : 90, hop = Math.max(d > 90 && me.lift < 40 ? Math.min(70, d * 0.12) : 0, over ? over + 5 - Math.min(me.lift, end) : 0);
  trip = { x0: me.x, y0: me.y, l0: me.lift, x, y, l1: end, t: 0, long: Math.min(2.6, 0.35 + Math.sqrt(d) * 0.075), arc: Math.max(0, hop), look0: me.look, tilt0: me.tilt, face: more.face ?? null, gate: more.gate ?? null };
};
const wallAt = (from, way, near, far) => {
  const mx = from.x + way.x * (near + far) / 2, my = -(from.z + way.z * (near + far) / 2), i = Math.floor(mx / CELL), j = Math.floor(my / CELL), vx = way.x, vy = -way.z, ox = from.x, oy = -from.z;
  let best = far, n = null;
  for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) {
    const e = tiles.get(name(a, b))?.edges;
    if (e) for (let k = 0; k < e.length; k += 8) {
      const dx = e[k + 2] - e[k], dy = e[k + 3] - e[k + 1], cross = vx * dy - vy * dx;
      if (Math.abs(cross) < 1e-6) continue;
      const qx = e[k] - ox, qy = e[k + 1] - oy, t = (qx * dy - qy * dx) / cross, u = (qx * vy - qy * vx) / cross;
      if (t < near || t >= best || u < -0.002 || u > 1.002) continue;
      const l = Math.hypot(dx, dy), side = cross > 0 ? -1 : 1;
      best = t;
      n = [dy / l * side, -dx / l * side];
    }
  }
  return n && { t: best, n };
};
const hit = (px, py) => {
  const v = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(), at = (t) => [camera.position.x + v.x * t, -(camera.position.z + v.z * t), camera.position.y + v.y * t];
  const meets = (t) => { const [x, y, z] = at(t), h = height(x, y); if (h === null) return "edge"; const d = deckAt(x, y); if (z <= (d !== null && z > d - 1.5 ? d : h)) return "ground"; return d === null && z - h < roofAt(x, y) ? "house" : null; };
  let was = 0.4, t = 0.6, what = null;
  while (t < 900 && !(what = meets(t))) { was = t; t += 0.25 + t * 0.012; }
  if (!what || what === "edge") return null;
  for (let k = 0; k < 8; k += 1) { const m = (was + t) / 2; if (meets(m)) t = m; else was = m; }
  const [x, y, z] = at(was);
  if (what === "house") {
    const [ix, iy] = at(t + 0.3), h = height(ix, iy) ?? 0;
    if (roofAt(x, y) > 0 && z - h >= roofAt(x, y) - 0.4) return { x, y, z, kind: "roof", normal: [0, 1, 0], far: was };
    const w = wallAt(camera.position, v, Math.max(0.2, was - 5), t + 6), n = w?.n ?? [-v.x, v.z], l = Math.hypot(...n) || 1, [wx, wy, wz] = at(w?.t ?? was);
    return { x: wx, y: wy, z: wz, kind: "wall", normal: [n[0] / l, 0, -n[1] / l], far: w?.t ?? was };
  }
  const g = (a, b) => deckAt(a, b) ?? height(a, b) ?? z, n = new THREE.Vector3(g(x - 0.7, y) - g(x + 0.7, y), 1.4, g(x, y + 0.7) - g(x, y - 0.7)).normalize();
  return { x, y, z, kind: "ground", normal: [n.x, n.y, n.z], far: was };
};
const visit = (h) => {
  const room = indoors();
  if (room) {
    let { x, y } = h;
    if (h.kind === "wall") { x += h.normal[0] * 1.5; y -= h.normal[2] * 1.5; }
    [x, y] = clearOf([room], x, y, h.z + (h.kind === "wall" ? 0 : 1.7), 0.5);
    trip = { x0: me.x, y0: me.y, l0: 0, x, y, l1: 0, t: 0, long: Math.min(2.4, 0.35 + Math.hypot(x - me.x, y - me.y) * 0.09), arc: 0, look0: me.look, tilt0: me.tilt, face: h.kind === "wall" ? Math.atan2(h.y - y, h.x - x) : null, z0: eye, z1: h.kind === "ground" ? h.z : eye };
    return;
  }
  const gate = h.kind === "wall" && me.lift < 40 ? mall?.porch(h.x, h.y) : null;
  if (gate) return go(gate.at[0] + gate.out[0] * 1.8, gate.at[1] + gate.out[1] * 1.8, true, { face: Math.atan2(-gate.out[1], -gate.out[0]), gate });
  if (h.kind === "roof") return go(h.x, h.y, false, { lift: roofAt(h.x, h.y) + 0.3 });
  if (h.kind === "ground") return go(...beside(solid, h.x, h.y));
  const nx = h.normal[0], ny = -h.normal[2];
  let back = 2;
  while (back < 7.5 && !solid(h.x + nx * (back + 1.6), h.y + ny * (back + 1.6))) back += 0.5;
  const [x, y] = beside(solid, h.x + nx * back, h.y + ny * back);
  go(x, y, true, { face: Math.atan2(h.y - y, h.x - x) });
};
const walls = await faces(scene);
const pin = cursor(scene, camera, (x, y, near) => { const h = height(x, y), d = deckAt(x, y); return d !== null && (h === null || Math.abs(d - near) < Math.abs(h - near)) ? d : h ?? near; });
let roadway = null, crowd = null, wheels = null, open = false, mall = null;
const indoors = () => (me.indoors === null || me.indoors === undefined ? null : mall);
const wayIn = () => inside(scene, renderer, camera).then((m) => { mall = m; if (indoors()) eye = m.walk.story(me.indoors).floor; if (window.lab) window.lab.mall = m; }).catch((e) => { console.warn("no way in", String(e)); me.indoors = null; });
if (me.indoors !== null && me.indoors !== undefined) wayIn(); else setTimeout(wayIn, 2500);
const settle = () => { if (tiles.size < 9 && performance.now() < 6000) { setTimeout(settle, 60); return; } open = true;
  folk(scene, { height, deck: deckAt, solid, posts: (x, y) => { const t = tileAt(x, y); return t?.posts ? t.posts.filter((p) => Math.abs(p.x - x) < 1.6 && Math.abs(p.y - y) < 1.6 && (!p.dream || me.dream)) : []; } }).then((f) => { crowd = f; if (window.lab) window.lab.crowd = f; }).catch((e) => { console.warn("no people", String(e)); });
  setTimeout(() => {
    traffic(scene, { height, deck: deckAt, people: () => crowd?.people ?? [], swept: (...a) => roadway?.sweep?.(...a) }).then((f) => { wheels = f; if (window.lab) window.lab.wheels = f; }).catch((e) => { console.warn("no traffic", String(e)); });
  }, 500);
};
settle();
let pointer = null, aim = null;
const turn = () => { me.dream = me.dream ? 0 : 1; uni.uWave.value.set(me.x, me.y, 0, me.dream); };
if (!me.dream) uni.uWave.value.w = 1, uni.uWave.value.z = 0;
const hand = fingers();
const stride = (k) => {
  if (indoors()) { slide += k; return; }
  const x = me.x + Math.cos(me.look) * k, y = me.y + Math.sin(me.look) * k;
  if (tileAt(x, y) && (above(me.x, me.y, x, y) <= me.lift || roofAt(me.x, me.y) > me.lift)) { me.x = x; me.y = y; }
};
let press = null, slide = 0;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  if (hand.down(e) === 1) press = { x: e.clientX, y: e.clientY, drag: false }; else if (press) press.drag = true;
});
for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, (e) => hand.up(e));
canvas.addEventListener("pointermove", (e) => {
  if (e.buttons && press) {
    const { dx, dy, wider } = hand.move(e);
    press.drag ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === "mouse" ? 7 : 12);
    if (press.drag) { me.look += dx * 0.003; me.tilt += dy * 0.003; pointer = null; if (wider) stride(wider * 0.05 * (1 + me.lift / 12)); }
  } else pointer = e.pointerType === "mouse" ? [e.clientX, e.clientY] : null;
});
canvas.addEventListener("click", (e) => {
  if (press?.drag) return;
  const room = indoors(), h = room ? room.hit(e.clientX, e.clientY) : hit(e.clientX, e.clientY);
  if (h) { visit(h); aim = h; (room?.pin ?? pin).press(); }
});
canvas.addEventListener("pointerleave", () => { pointer = null; });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); const k = -Math.sign(e.deltaY) * Math.min(30, Math.abs(e.deltaY)) * 0.06 * (1 + me.lift / 12); stride(k); }, { passive: false });
const save = () => { if (!still) sessionStorage.setItem("me", JSON.stringify(me)); };
if (!still) {
  listen(() => new EventSource("/news"), () => location.reload(), setTimeout);
  addEventListener("pagehide", save);
}
addEventListener("pagehide", () => { renderer.setAnimationLoop(null); for (const [k, t] of [...tiles]) drop(k, t); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); canvas.width = canvas.height = 1; });

const ui = chrome({ me, still, tiles, busy, decks, go, clearSpot, solid, turn, tour: () => trip, speed: () => speed, street: () => (indoors() ? mall.label(eye ?? 0) : street), roads: () => roads });
let told = 0, street = "", speed = 0, boost = 0, vx = 0, vy = 0, before = 0, eye = null, slow = 0, count = 0, clock = 0, awake = 0, within = 0;
let cast = "", nearby = 0, placed = false;
let middle = [1e9, 1e9, 0], shaded = 0;
const start = performance.now();
const nerd = stats(renderer, () => ({ blocks: tiles.size, growing: busy.size, built, fronts: [...tiles.values()].filter((t) => t.fronts?.group).length, x: me.x, y: me.y, height: (eye ?? 0) + me.lift, speed, scale: sharp }));
if (still) Object.assign(window, { lab: { renderer, scene, tiles, camera, THREE, hit, me, solid, wallAt, trip: () => trip, cast: () => cast } });
input.on("stats", nerd.cycle);
const HOURS = [0, 3, 5, 6.5, 8, 9.6, 12, 15, 18, 20, 21, 22.5];
const step2 = (by) => { const { hour } = world.get(), at = by > 0 ? HOURS.findIndex((h) => h > hour + 0.01) : HOURS.findLastIndex((h) => h < hour - 0.01); world.set({ hour: HOURS[at < 0 ? (by > 0 ? 0 : HOURS.length - 1) : at] }); };
input.on("later", () => step2(1));
input.on("earlier", () => step2(-1));
input.on("season", () => world.set({ season: seasons[(seasons.indexOf(world.get().season) + 1) % 4] }));
const PULL = 14, LEAP = Math.sqrt(2 * PULL * 1.2);
let hop = 0, leap = 0;
input.on("jump", () => {
  if (me.lift > 0.5 && Math.abs(me.lift - roofAt(me.x, me.y) - 0.3) > 0.3) return false;
  if (!hop && !trip) { hop = 0.001; leap = LEAP; }
});
const log = report(renderer, still);
grow();
lifts(renderer);
renderer.setAnimationLoop((now) => {
  nerd.begin();
  log.begin();
  const dt = Math.min(0.05, (now - before) / 1000), raw = now - before, room = indoors();
  before = now;
  uni.uT.value = (now - start) / 1000;
  drain(tiles.size < 20 ? 24 : 5);
  tick(uni.uT.value);
  shift(dt, now);
  weather(melt[0], innerHeight * sharp);
  if (melt[0] > 0.004 && open) { if (!roadway) { roadway = {}; streets(renderer).then((r) => { roadway = r; if (window.lab) window.lab.roadway = r; }).catch((e) => { console.warn("no winter streets", String(e)); }); } roadway.step?.(me.x, me.y, uni.uT.value); }
  let { walk: [right, ahead], look: [lookX, lookY], up, hurry: push } = input.read(still), going = Math.min(1, Math.hypot(ahead, right));
  const goal = going * (push ? (me.lift > 6 ? (boost > 2.5 ? 110 : 60) : 22) : 5 + Math.min(me.lift, 60) * 0.35);
  boost = push && going > 0.8 && me.lift > 6 ? boost + dt : 0;
  speed += (goal - speed) * Math.min(1, dt * (goal > speed ? 1.8 : 4));
  const pace = speed * dt / Math.max(going, 0.01);
  const wideLook = 68 + Math.min(20, speed * 0.17);
  if (Math.abs(camera.fov - wideLook) > 0.2) { camera.fov = wideLook; camera.updateProjectionMatrix(); }
  me.look -= lookX * 1.9 * dt;
  me.tilt = THREE.MathUtils.clamp(me.tilt + lookY * 1.3 * dt, -1.45, 1.45);
  if (hop && up > 0) { me.lift += hop; hop = 0; }
  if (hop) { hop = Math.max(0, hop + leap * dt); leap -= PULL * dt; }
  me.lift = room ? 0 : THREE.MathUtils.clamp(me.lift + up * (10 + me.lift * 0.5) * dt, 0, 260);
  if (room && slide) { const k = Math.sign(slide) * Math.min(Math.abs(slide), 6 * dt); slide = Math.abs(slide) > 0.01 ? slide - k : 0; ahead += k / Math.max(pace, 0.001); }
  const c = Math.cos(me.look), s = Math.sin(me.look);
  const mx = (c * ahead + s * right) * pace, my = (s * ahead - c * right) * pace;
  const free = room ? (a, b) => room.ground(a, b, eye) !== null : (a, b) => !!tileAt(a, b) && (![[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([i, j]) => roofAt(a + i, b + j) > me.lift) || roofAt(me.x, me.y) > me.lift);
  const ox = me.x, oy = me.y;
  if (free(me.x + mx, me.y)) me.x += mx;
  if (free(me.x, me.y + my)) me.y += my;
  if (dt) vx += ((me.x - ox) / dt - vx) * 0.1, vy += ((me.y - oy) / dt - vy) * 0.1;
  if (trip) {
    if (going > 0.2) trip = null;
    else {
      trip.t = Math.min(1, trip.t + dt / trip.long);
      const e = trip.t < 0.5 ? 4 * trip.t ** 3 : 1 - (-2 * trip.t + 2) ** 3 / 2;
      me.x = trip.x0 + (trip.x - trip.x0) * e;
      me.y = trip.y0 + (trip.y - trip.y0) * e;
      me.lift = trip.l0 + (trip.l1 - trip.l0) * e + Math.sin(Math.PI * e) * trip.arc;
      if (trip.face !== null) { const left = Math.atan2(Math.sin(trip.face - trip.look0), Math.cos(trip.face - trip.look0)); me.look = trip.look0 + left * e; me.tilt = trip.tilt0 + (0.12 - trip.tilt0) * e; }
      if (trip.t >= 1) { const { gate } = trip; trip = null; if (gate && mall) eye = mall.enter(gate); }
    }
  }
  if (eye !== null && !(trip && trip.t < 0.97) && !(me.indoors != null && !mall)) {
    if (room) room.carry(dt, eye);
    [me.x, me.y] = clearOf(room ? [room] : around(tiles, CELL, me.x, me.y), me.x, me.y, eye + 1.7 + me.lift, room ? 0.42 : 0.7);
    if (!room && me.lift < 3.5) {
      for (const t of around(tiles, CELL, me.x, me.y)) if (t?.posts) [me.x, me.y] = offPosts(t.posts.filter((p) => Math.abs(p.x - me.x) < 3 && Math.abs(p.y - me.y) < 3 && (!p.dream || me.dream)), me.x, me.y);
      if (wheels && me.lift < 1.6) [me.x, me.y] = offBoxes(wheels.rides, me.x, me.y);
    } else if (room) [me.x, me.y] = offPosts(room.posts(me.x, me.y, eye), me.x, me.y, 0.25);
    const gate = mall?.door(me.x - ox, me.y - oy);
    if (gate) { eye = room ? mall.leave(gate) : mall.enter(gate); trip = null; }
    within = !room && !gate && me.lift < 3 && !trip && solid(me.x, me.y) && roofAt(me.x, me.y) > me.lift ? within + dt : 0;
    if (within > 0.6) { within = 0; const [x, y] = clearSpot(me.x, me.y); go(x, y); }
  }
  const hall = indoors();
  let ground = hall ? (trip?.z1 !== undefined ? trip.z0 + (trip.z1 - trip.z0) * trip.t : hall.ground(me.x, me.y, eye ?? hall.walk.story(me.indoors).floor) ?? eye) : height(me.x, me.y) ?? eye ?? 70;
  const deck = hall ? null : deckAt(me.x, me.y);
  if (deck !== null && (eye === null || eye + me.lift > deck - 2.5)) ground = Math.max(ground, deck);
  eye = eye === null ? ground : eye + (ground - eye) * Math.min(1, dt * 9);
  const top = eye + 1.7 + me.lift + hop;
  camera.position.set(me.x, top, -me.y);
  camera.lookAt(me.x + c * Math.cos(me.tilt), top + Math.sin(me.tilt), -me.y - s * Math.cos(me.tilt));
  uni.uMe.value.set(me.x, me.y, top);
  camera.updateMatrixWorld();
  log.part("move");
  const mark1 = hall?.pin ?? pin;
  if (trip && aim) mark1.show(dt, aim, Math.min(1, (1 - trip.t) * 3)); else { aim = null; const h = pointer && !trip && input.device() === "mouse" ? (hall ? hall.hit(...pointer) : hit(...pointer)) : null; mark1.show(dt, h && h.far > 1.6 ? h : null); }
  if (uni.uWave.value.z < 1e5) uni.uWave.value.z += dt * (me.dream || clock > 0.1 ? 55 + uni.uWave.value.z * 0.25 : 0);
  if (!me.dream && uni.uWave.value.w === 1) uni.uWave.value.z = 0;
  const size = 118 + me.lift, sc = sun.shadow.camera;
  if (Math.abs(sc.right - size) > 12) { Object.assign(sc, { left: -size, right: size, top: size, bottom: -size }); sc.updateProjectionMatrix(); }
  const step = size * 2 / 3072 * Math.round(3072 / size / 2 * 14), [cx, cy] = [me.x, me.y].map((v, k) => (Math.abs(v - middle[k]) > 14 || Math.abs(middle[2] - step) > 0.01 ? Math.round(v / step) * step : middle[k]));
  middle = [cx, cy, step];
  sun.target.position.set(cx, Math.round(eye / 6) * 6, -cy);
  const mark = `${sunWay.x.toFixed(3)} ${sunWay.y.toFixed(3)} ${melt[3].toFixed(1)} ${cx} ${cy} ${sc.right} ${tiles.size} ${nearby}`;
  if (now - shaded > 125 && (mark !== cast || (uni.uWave.value.z > 0 && uni.uWave.value.z < 900 && count % 5 === 0))) { cast = mark; shaded = now; renderer.shadowMap.needsUpdate = true; }
  sun.position.copy(sun.target.position).addScaledVector(sunWay, 260);
  if (camera.aspect !== innerWidth / innerHeight) {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  log.part("pointer");
  if (now > awake) {
    awake = now + 60;
    grow();
    marks.show();
    if (!placed && tileAt(me.x, me.y)) { placed = true; if (me.indoors == null && me.lift < 3 && (fresh ? !roomy(solid, me.x, me.y) : solid(me.x, me.y))) [me.x, me.y] = clearSpot(me.x, me.y); }
    ui.tick();
    walls.show(me.x, me.y);
    const budget = { left: 1 };
    nearby = 0;
    for (const [k, t] of tiles) {
      const far = Math.hypot(t.i * CELL + HALF - me.x, t.j * CELL + HALF - me.y);
      if (farFrom(t.i * CELL + HALF, t.j * CELL + HALF, me, trip) > FORGET) drop(k, t);
      else { if (far < 170 && t.fine < 1024) aerial(t, 1024); const fine = LEVELS[far < 230 ? 0 : far < 460 ? 1 : 2]; if (t.land.geometry.index !== fine) t.land.geometry.setIndex(fine); showPlants(t, far); showStreet(t, me.x, me.y); signs(t, me.x, me.y, walls.covers); showFronts(t, me.x, me.y, solid, budget); nearby += t.group.children.length; }
    }
  }
  if (open && !hall) forest(scene, camera, [...tiles.values()].map((t) => t.grove), { x: cx, y: cy, r: size * 1.42 });
  log.part("city");
  mall?.step(Math.min(dt, 0.1), eye ?? 0);
  if (!hall) { crowd?.step(Math.min(dt, 0.1)); wheels?.step(Math.min(dt, 0.1)); }
  log.part("people");
  log.draw(() => { renderer.render(hall ? hall.scene : scene, camera); });
  log.part("draw");
  nerd.end();
  clock += dt;
  count += 1;
  slow += raw;
  if (count === 45) {
    const f = 45000 / slow;
    if (clock > 6 && !still) { eyes = judge(eyes, f, slow / 1000, most); if (eyes.now !== sharp) renderer.setPixelRatio(sharp = eyes.now); }
    document.body.dataset.fps = f.toFixed(0);
    count = slow = 0;
  }
  if (now > told) { told = now + 300; let best = 30, text = ""; for (const [t, c] of roads) for (let k = 2; k < c.length; k += 2) { const ax = c[k - 2], ay = c[k - 1], dx = c[k] - ax, dy = c[k + 1] - ay, u = Math.max(0, Math.min(1, ((me.x - ax) * dx + (me.y - ay) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(me.x - ax - dx * u, me.y - ay - dy * u); if (q < best) best = q, text = t; } street = text; }
  document.body.dataset.tiles = tiles.size;
  document.body.dataset.calls = renderer.info.render.calls;
  document.body.dataset.tris = renderer.info.render.triangles;
});
