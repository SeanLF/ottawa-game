import * as THREE from "three";
import { CELL, HALF, lots, me, patch, uni } from "../core/core";
import { paintingOn } from "../drawn/gables";
import { banks, type Seat } from "../seats/places.ts";
import { low, type Placed, street, type Wall } from "./compose";
import { H, shape, W } from "./parts";
import type { Roof } from "./roofplan";
import { sills } from "./sills.ts";
import { styles } from "./styles";
import { WOOD } from "./wood.glsl";

uni.uStyles.value = styles.length;
styles.forEach((s, k) => {
  uni.uTimber.value[k] = s.timber;
});
const leaf = (() => {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    r = lots(33);
  if (!g) throw new Error("no canvas");
  c.width = c.height = 256;
  for (let k = 0; k < 46; k += 1) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 104,
      l = 110 + r() * 140,
      w = 9 + r() * 8;
    g.save();
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.rotate(a + (r() - 0.5) * 1.6);
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath();
    g.moveTo(-w * 1.7, 0);
    g.quadraticCurveTo(0, -w, w * 1.9, 0);
    g.quadraticCurveTo(0, w, -w * 1.7, 0);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
})();
const leafy =
  "uniform sampler2D leafs; vec4 leafF(vec2 at, float seed) { bool vine = at.x > 1.5; vec2 q = vec2(vine ? at.x - 2.0 : at.x, at.y); vec4 c = texture2D(leafs, q); if (vine) c.a = mix(c.a, stems(q * 0.45 + floor(seed), seed, 0.45 * fwidth(q.x)) * step(q.y * 0.9, 0.95), wintered(uGarden.w, seed)); return c; }";
const head =
  "attribute float slot; attribute vec4 kind; varying float vSlot; varying vec4 vKind; varying vec2 vUvB; varying vec3 vIn; varying vec3 vRay;";
const body = `
vSlot = slot; vKind = kind; vUvB = uv; vec2 place = vec2(instanceMatrix[3].x, -instanceMatrix[3].z); float come = smoothstep(0.35, 0.95, dreamAt(place)); transformed.z *= come; if (come < 0.01 || doorway(vec3(place, instanceMatrix[3].y), 2.0)) transformed *= 0.0;
if (slot > 2.5 && slot < 3.5) transformed.x += 0.03 * sin(uT * 1.6 + position.x * 4.0 + place.x);
vIn = transformed; vec3 wide1 = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), 1.0); vec3 out1 = (instanceMatrix * vec4(transformed, 1.0)).xyz - uMe.xzy * vec3(1.0, 1.0, -1.0); vRay = vec3(dot(normalize(instanceMatrix[0].xyz), out1), dot(vec3(0.0, 1.0, 0.0), out1), dot(normalize(instanceMatrix[2].xyz), out1)) / wide1;`;
const tones = `
varying float vSlot; varying vec4 vKind; varying vec2 vUvB; varying vec3 vIn; varying vec3 vRay; ${leafy}
${WOOD}
vec3 cloth1(float k) { return k < 0.5 ? vec3(0.62, 0.36, 0.07) : k < 1.5 ? vec3(0.50, 0.15, 0.08) : k < 2.5 ? vec3(0.07, 0.20, 0.13) : k < 3.5 ? vec3(0.70, 0.62, 0.46) : k < 4.5 ? vec3(0.06, 0.24, 0.25) : vec3(0.26, 0.10, 0.18); }
vec3 room1(vec3 p, vec3 ray, float seed, float shop, out float lit) {
  vec3 d = normalize(ray); d += vec3(equal(d, vec3(0.0))) * 1e-4; float deep = shop > 0.5 ? 6.0 : 4.2; vec3 lo = vec3(-1.8, 0.0, -deep), hi = vec3(1.8, 3.05, 0.9), t = (mix(lo, hi, step(0.0, d)) - p) / d; float s = min(t.x, min(t.y, t.z)); vec3 q = p + d * s; float dim = 0.55 + 0.45 * hash1(seed);
  vec3 warm = mix(vec3(0.62, 0.45, 0.28), vec3(0.72, 0.62, 0.48), hash1(seed + 3.0)), c;
  if (s == t.y) c = d.y < 0.0 ? vec3(0.33, 0.20, 0.10) * (0.8 + 0.3 * step(0.5, fract(q.x * 3.0))) : warm * 1.15 + vec3(1.2, 0.85, 0.45) * exp(-4.0 * length(q.xz - vec2(0.4, -1.6)));
  else {
    vec2 w = s == t.x ? q.zy : q.xy; c = warm * (0.6 + 0.25 * w.y / 3.0);
    vec2 g = vec2(w.x * 2.2, w.y * 2.4), id = floor(g), f = fract(g); float shelf = step(0.66, hash2(vec2(floor(seed * 3.0), s == t.x ? 1.0 : 2.0)) + shop * 0.35);
    if (shelf > 0.5 && w.y > 0.25 && w.y < 2.2) { float tall = 0.35 + 0.5 * hash2(id + seed); vec3 thing = mix(vec3(0.42, 0.24, 0.13), vec3(0.58, 0.46, 0.30), hash2(id * 1.7 + seed)); thing = mix(thing, hash1(seed + 5.0) < 0.5 ? vec3(0.20, 0.30, 0.22) : vec3(0.46, 0.17, 0.10), step(0.78, hash2(id + 9.0))); c = f.y < 0.09 ? vec3(0.22, 0.13, 0.07) : f.y < 0.09 + tall && f.x > 0.12 && f.x < 0.9 ? thing : c * 0.55; }
    else if (hash2(id + seed * 2.0) > 0.86 && f.x > 0.15 && f.x < 0.85 && f.y > 0.2 && f.y < 0.8) c = mix(vec3(0.20, 0.32, 0.36), vec3(0.70, 0.42, 0.20), hash2(id * 3.0));
  }
  lit = dim * (0.35 + 0.65 * exp(0.22 * q.z)); return c;
}`;
const front = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
  "front",
  head,
  body,
  tones,
  {
    color_fragment: `float seedF = vKind.z; vec3 wood = wood1(vKind.x) * (0.86 + 0.28 * hash1(seedF)), glowF = vec3(0.0); float roughF = 0.8;
if (vSlot < 1.5 || vSlot > 7.5 && vSlot < 8.5) { float fine = 1.0 - smoothstep(0.01, 0.05, fwidth(vUvB.y)), grain = noise2(vUvB * vec2(1.6, 22.0) + seedF) * 0.6 + noise2(vUvB * vec2(5.0, 90.0) + seedF) * 0.4 * fine; vec3 c = vSlot > 7.5 ? mix(wood, vec3(0.42, 0.30, 0.18), 0.55) : vSlot > 0.5 ? wood * 1.12 : wood * 0.92; if (vSlot > 0.5 && vSlot < 1.5) c *= 0.88 + 0.24 * hash1(floor(vUvB.y / 0.15) + seedF); diffuseColor.rgb = c * (0.66 + 0.5 * grain); }
else if (vSlot < 2.5) { float litF, shopF = step(0.5, vKind.w); vec3 inF = room1(vIn, vRay, seedF, shopF, litF); diffuseColor.rgb = inF * 0.12; glowF = inF * litF * (0.55 + 0.35 * shopF); roughF = 0.04; }
else if (vSlot < 3.5) { bool vine = vUvB.x > 1.5; vec4 lf = leafF(vUvB, seedF); if (lf.a < 0.45) discard; float n1 = noise2(vIn.xy * 2.3 + seedF); vec3 g1 = mix(vec3(0.075, 0.15, 0.04), vec3(0.26, 0.36, 0.10), n1) * (0.5 + 1.0 * lf.g); float fl = 0.85 * step(0.80, noise2(vIn.xy * 7.0 + seedF * 3.0)) * step(0.55, hash1(floor(seedF))); vec3 petal = hash1(seedF + 2.0) < 0.4 ? vec3(0.72, 0.60, 0.50) : hash1(seedF + 2.0) < 0.7 ? vec3(0.60, 0.17, 0.12) : vec3(0.66, 0.42, 0.08); diffuseColor.rgb = vine ? vined(g1, petal, fl, vIn.xy, seedF) : boxed(g1, petal, fl, vIn.xy, seedF); glowF = diffuseColor.rgb * 0.12; roughF = 0.9; }
else if (vSlot < 4.5) { float band = step(0.5, fract(vUvB.x / 0.6)); vec3 c = cloth1(vKind.y); diffuseColor.rgb = mix(c, hash1(seedF + 7.0) < 0.5 ? vec3(0.68, 0.61, 0.48) : c * 0.86, band) * (0.9 + 0.12 * noise2(vUvB * 40.0)); glowF = diffuseColor.rgb * 0.10; roughF = 0.95; }
else if (vSlot < 5.5) { vec2 q3 = vUvB / vec2(3.6, 3.3); float a3 = hash1(seedF + 1.0), b3 = hash1(seedF + 2.0); vec3 sky3 = a3 < 0.35 ? vec3(0.66, 0.50, 0.30) : a3 < 0.7 ? vec3(0.30, 0.46, 0.50) : vec3(0.66, 0.36, 0.24), far3 = b3 < 0.5 ? vec3(0.16, 0.30, 0.27) : vec3(0.44, 0.24, 0.30), near3 = b3 < 0.5 ? vec3(0.55, 0.30, 0.10) : vec3(0.12, 0.24, 0.16);
  vec3 c = mix(sky3, sky3 * 1.35, q3.y); c = mix(c, vec3(0.80, 0.58, 0.20), 1.0 - smoothstep(0.42, 0.435, distance(vUvB, vec2(0.9 + 1.5 * a3, 2.35)))); c = mix(c, vec3(0.80, 0.70, 0.52), box1(0.47, 0.50, distance(vUvB, vec2(0.9 + 1.5 * a3, 2.35)), 0.006));
  float hill = 0.46 + 0.13 * sin(q3.x * 5.0 + seedF), hill2 = 0.28 + 0.10 * sin(q3.x * 7.0 - seedF * 2.0), wave = 0.12 + 0.03 * sin(q3.x * 22.0 + seedF); c = mix(c, far3, 1.0 - smoothstep(hill - 0.004, hill + 0.004, q3.y)); c = mix(c, near3, 1.0 - smoothstep(hill2 - 0.004, hill2 + 0.004, q3.y)); c = mix(c, vec3(0.13, 0.32, 0.38), 1.0 - smoothstep(wave - 0.004, wave + 0.004, q3.y));
  diffuseColor.rgb = c * (0.82 + 0.22 * noise2(vUvB * 6.0) + 0.08 * noise2(vUvB * 40.0)); roughF = 0.95; }
else if (vSlot < 6.5) { diffuseColor.rgb = vec3(0.9, 0.7, 0.4); glowF = vec3(1.2, 0.75, 0.32); }
else if (vSlot > 8.5) { vec2 st = vUvB / vec2(0.42, 0.24); st.x += 0.5 * mod(floor(st.y), 2.0); vec2 sf2 = fract(st); float seam2 = 1.0 - box1(0.03, 0.97, sf2.x, 0.02) * box1(0.05, 0.95, sf2.y, 0.03); diffuseColor.rgb = vec3(0.44, 0.38, 0.28) * (0.8 + 0.35 * hash2(floor(st) + floor(seedF))) * (1.0 - 0.5 * seam2); roughF = 0.95; }
else { vec2 g2 = vIn.xz * 9.0; float id2 = hash2(floor(g2) + floor(seedF)); vec3 a2 = hash1(floor(vIn.x * 2.56 + 9.0) + seedF) < 0.35 ? vec3(0.55, 0.13, 0.05) : hash1(floor(vIn.x * 2.56 + 9.0) + seedF) < 0.65 ? vec3(0.62, 0.40, 0.07) : vec3(0.20, 0.32, 0.08); vec2 f2 = fract(g2) - 0.5; float round1 = 1.0 - smoothstep(0.32, 0.5, length(f2)); diffuseColor.rgb = vIn.y > 0.64 ? mix(vec3(0.05), a2 * (0.75 + 0.5 * id2), round1) : wood1(2.0) * (0.7 + 0.4 * noise2(vUvB * vec2(2.0, 30.0))); }`,
    roughnessmap_fragment: "roughnessFactor = roughF;",
    emissivemap_fragment: "totalEmissiveRadiance = glowF;",
  },
  { leafs: { value: leaf } },
);
const shade = patch(
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
  "frontDepth",
  head,
  body,
  `varying float vSlot; varying vec4 vKind; varying vec2 vUvB; ${leafy}`,
  { map_fragment: "if (vSlot > 2.5 && vSlot < 3.5 && leafF(vUvB, vKind.z).a < 0.45) discard;" },
  { leafs: { value: leaf } },
);

export interface Fronted {
  i: number;
  j: number;
  group: THREE.Group;
  roof?: Roof | null;
  fronts?: { walls: () => Wall[]; group: THREE.Group | null };
}
const sat = new Map<THREE.Group, Seat[]>();
banks.set("fronts", {
  near: function* (x, y) {
    if (me.dream > 0)
      for (const [group, seats] of sat)
        if (group.visible) for (const s of seats) if (Math.abs(s.x - x) < 4 && Math.abs(s.y - y) < 4) yield s;
  },
});
const raise = (tile: Fronted, walls: Wall[], blocked: (x: number, y: number) => boolean) => {
  const heap = new Map<string, Placed[]>(),
    group = new THREE.Group();
  const add = (p: Placed) => {
    const key = `${p.part}|${p.plants ? 1 : 0}`,
      list = heap.get(key);
    if (list) list.push(p);
    else heap.set(key, [p]);
  };
  for (const wall of walls)
    for (const p of street(
      styles,
      {
        ...wall,
        from: low(wall.from),
        to: tile.roof?.tops[wall.at] ?? low(wall.to),
        covered: !!tile.roof?.covered[wall.at],
        plain: paintingOn(wall) !== null,
      },
      blocked,
    ))
      add(p);
  for (const g of tile.roof?.gables ?? []) add({ ...g, part: "Gable", plants: g.seed % 1 < 0.5 });
  const at = new THREE.Object3D();
  for (const [key, list] of heap) {
    const [part, plants] = key.split("|"),
      g = shape(part as Placed["part"], plants === "1"),
      own = new THREE.InstancedBufferGeometry();
    own.index = g.index;
    own.userData.plain = g.userData.plain;
    Object.assign(own.attributes, g.attributes);
    const kind = new Float32Array(list.length * 4),
      m = new THREE.InstancedMesh(own, front, list.length);
    list.forEach((p, k) => {
      const style = styles[p.style];
      at.position.set(p.x, p.z, -p.y);
      at.rotation.y = p.turn;
      at.scale.set(p.wide / W, part === "Eave" ? 1 : p.tall / H, part === "Eave" ? p.tall : 1);
      at.updateMatrix();
      m.setMatrixAt(k, at.matrix);
      kind.set(
        [style.timber, style.cloth, p.seed, part === "Shopfront" || part === "Arcade" || part === "Arch" ? 1 : 0],
        k * 4,
      );
    });
    own.setAttribute("kind", new THREE.InstancedBufferAttribute(kind, 4));
    m.customDepthMaterial = shade;
    m.castShadow = m.receiveShadow = true;
    let seen = own.drawRange;
    m.onBeforeShadow = () => {
      seen = { ...own.drawRange };
      own.setDrawRange(0, g.userData.plain);
    };
    m.onAfterShadow = () => own.setDrawRange(seen.start, seen.count);
    m.computeBoundingSphere();
    group.add(m);
  }
  sat.set(
    group,
    (heap.get("Seat|0") ?? []).concat(heap.get("Seat|1") ?? []).flatMap((p) => sills(p, p.wide / W, p.tall / H)),
  );
  tile.group.add(group);
  return group;
};
export const dropFronts = (tile: Pick<Fronted, "fronts" | "group">): void => {
  const group = tile.fronts?.group;
  if (!tile.fronts || !group) return;
  for (const m of group.children as THREE.InstancedMesh[]) {
    for (const name of Object.keys(m.geometry.attributes)) if (name !== "kind") m.geometry.deleteAttribute(name);
    m.geometry.setIndex(null).dispose();
    m.dispose();
  }
  sat.delete(group);
  tile.group.remove(group);
  tile.fronts.group = null;
};
const SHOW = 190,
  HIDE = 260,
  PLAIN = 80;
/** Close by a front has its battens, bars and leaves; from PLAIN metres it is drawn plain. */
const detail = (group: THREE.Group, i: number, j: number, x: number, y: number) => {
  const far = Math.hypot(
      Math.max(Math.abs(i * CELL + HALF - x) - HALF, 0),
      Math.max(Math.abs(j * CELL + HALF - y) - HALF, 0),
      uni.uMe.value.z,
    ),
    plain = far > PLAIN;
  if (group.userData.plain === plain) return;
  group.userData.plain = plain;
  for (const { geometry: g } of group.children as THREE.InstancedMesh[])
    g.setDrawRange(plain ? 0 : g.userData.plain, plain ? g.userData.plain : Number.POSITIVE_INFINITY);
};
/** Does this block still get its shop fronts, seen from here? */
export const lacksFronts = ({ fronts, i, j }: Fronted, x: number, y: number): boolean =>
  Boolean(
    fronts && !fronts.group && uni.uWave.value.z > 1 && Math.hypot(i * CELL + HALF - x, j * CELL + HALF - y) < SHOW,
  );
export const showFronts = (
  tile: Fronted,
  x: number,
  y: number,
  blocked: (x: number, y: number) => boolean,
  budget: { left: number },
) => {
  const f = tile.fronts;
  if (!f) return;
  if (f.group) detail(f.group, tile.i, tile.j, x, y);
  const far = Math.hypot(tile.i * CELL + HALF - x, tile.j * CELL + HALF - y),
    on = uni.uWave.value.z > 1;
  if (!f.group && on && far < SHOW && budget.left > 0 && tile.roof !== undefined) {
    budget.left -= 1;
    f.group = raise(tile, f.walls(), blocked);
    detail(f.group, tile.i, tile.j, x, y);
  } else if (far > HIDE) dropFronts(tile);
  if (f.group) f.group.visible = on && Math.hypot(far, me.lift) < HIDE;
};
