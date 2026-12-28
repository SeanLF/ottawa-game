import { identified } from "../contracts/material-looks.ts";
import * as THREE from "three";
import { CELL, me, name, patch, uni } from "../core/core";
import { oneDrawing } from "../draw/onecopy";
import { ACROSS, art, DOWN, FIRST, GRATE, IRONS, MOTIFS, STUDS } from "../draw/covers-art";
import { steam } from "./steam";

export type Cover = [x: number, y: number, turn: number, sort: number, seed: number];
const TILE = 4;
const SPREAD = 2.6,
  ROUND = 0.66,
  DRAIN = 0.62,
  PLATE = 0.612,
  SEEN = 46,
  MOVED = 4,
  MOST = 600,
  STEP = 0.8;
const material = () => {
  const board = art(document.createElement("canvas")),
    page = oneDrawing(new THREE.CanvasTexture(board));
  page.colorSpace = THREE.SRGBColorSpace;
  page.anisotropy = 8;
  return patch(
    new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    }),
    identified("covers"),
    "attribute vec4 mark; varying vec4 vMark; varying vec2 vOn; varying vec2 vAt;",
    "vMark = mark; vOn = position.xz * 2.0; vAt = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz * vec2(1.0, -1.0);",
    `varying vec4 vMark; varying vec2 vOn; varying vec2 vAt; uniform sampler2D uCovers; float worn = 0.9, iron = 0.0;
vec4 plate(float slot, vec2 p) { vec2 cell = vec2(${ACROSS}.0, ${DOWN}.0), at = clamp(p * 0.5 + 0.5, 0.004, 0.996); at = (vec2(mod(slot, cell.x), floor(slot / cell.x)) + vec2(at.x, 1.0 - at.y)) / cell; at.y = 1.0 - at.y; return textureGrad(uCovers, at, dFdx(p) * 0.5 / cell, dFdy(p) * 0.5 / cell); }`,
    {
      color_fragment: `
float dreamt = step(0.5, dreamAt(vAt)), rate = mod(vMark.z, 2.0); bool studs = vMark.z > 3.5; float far = length(vViewPosition), reach = 1.0 - smoothstep(${(SEEN * 0.72).toFixed(1)}, ${SEEN}.0, far); bool drain = rate > 0.5;
vec2 on = vOn * (studs ? 1.0 : ${SPREAD.toFixed(1)}); float slot = studs ? ${STUDS}.0 : drain ? ${GRATE}.0 : mix(vMark.x, vMark.y, dreamt), from = studs ? 0.0 : drain ? max(abs(on.x), abs(on.y) * 1.32) : length(on), soft = fwidth(from) + 0.01, inside = 1.0 - smoothstep(1.0 - soft, 1.0, from);
vec4 drawnAt = plate(slot, on); float rough = noise2((vAt + on * 0.33) * 9.0), centre = 1.0 - smoothstep(0.1, 0.9, from); vec3 metal = drawnAt.rgb; iron = inside;
if (studs) { metal *= 0.82 + 0.3 * rough; worn = 0.82; } else if (dreamt < 0.5 || drain) { metal = mix(metal, metal * vec3(1.12, 0.94, 0.78), 0.55 * rough * (1.0 - centre)) * (0.75 + 0.55 * centre); worn = mix(0.75, 0.34, centre * smoothstep(0.08, 0.16, drawnAt.r)); } else { metal *= 0.86 + 0.14 * rough; worn = 0.7; }
float patchy = drain ? 0.0 : step(vMark.w, 0.45) * (1.0 - dreamt), edge = 1.55 + 0.1 * noise2(vec2(atan(on.y, on.x) * 3.0, vMark.w * 40.0)), mend = patchy * (1.0 - smoothstep(edge - 0.08, edge, from)) * 0.5, grime = (1.0 - smoothstep(1.0, 1.14, from)) * 0.45;
float cold = smoothstep(0.1, 0.6, uSeason.x), warm = cold * (1.0 - smoothstep(1.15, 2.1 + 0.5 * rough, from)) * (drain ? 0.35 : 0.85);
float cover = max(max(mend, grime), warm); vec3 ground = mix(vec3(0.045, 0.044, 0.043), vec3(0.03, 0.031, 0.033), warm);
diffuseColor = vec4(mix(ground, metal, inside), mix(cover, 1.0, inside) * reach * (1.0 - oldAt(vAt)) * (1.0 - dreamt * step(1.5, vMark.z)) * (studs ? 1.0 - 0.9 * cold * smoothstep(0.25, 0.6, rough) : 1.0)); if (diffuseColor.a < 0.01) discard; worn = mix(mix(0.95, 0.35, warm), worn, inside); ploughed = 1.0;`,
      roughnessmap_fragment: "roughnessFactor = worn;",
      metalnessmap_fragment: "metalnessFactor = studs ? 0.0 : iron * (1.0 - step(0.5, dreamAt(vAt))) * 0.35;",
    },
    { uCovers: { value: page } },
  );
};
export const covers = (
  scene: THREE.Scene,
  rows: Record<string, Cover[]>,
  height: (x: number, y: number) => number | null,
) => {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    marks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage),
    mesh = new THREE.InstancedMesh(flat.setAttribute("mark", marks), material(), MOST);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;
  mesh.name = "covers";
  scene.add(mesh);
  const up = new THREE.Vector3(),
    ahead = new THREE.Vector3(),
    side = new THREE.Vector3(),
    own = new THREE.Matrix4();
  const breath = steam(scene, height);
  let last = { x: 1e9, y: 1e9, cold: false },
    late = true;
  const lay = ([x, y, turn, sort, seed]: Cover, k: number): boolean => {
    const z = height(x, y),
      e = height(x + STEP, y),
      w = height(x - STEP, y),
      n = height(x, y + STEP),
      s = height(x, y - STEP);
    if (z === null || e === null || w === null || n === null || s === null) return false;
    up.set((w - e) / (2 * STEP), 1, (n - s) / (2 * STEP)).normalize();
    side
      .set(Math.cos(turn), 0, -Math.sin(turn))
      .addScaledVector(up, -(Math.cos(turn) * up.x - Math.sin(turn) * up.z))
      .normalize();
    ahead.crossVectors(side, up);
    const wide = sort & TILE ? PLATE : (sort & 1 ? DRAIN : ROUND) * SPREAD;
    own
      .makeBasis(side.multiplyScalar(wide), up, ahead.multiplyScalar(wide))
      .setPosition(x, z + 0.012, -y)
      .toArray(mesh.instanceMatrix.array, k * 16);
    marks.setXYZW(k, seed % IRONS, FIRST + (Math.floor(seed / 7) % MOTIFS), sort, (seed % 97) / 97);
    return true;
  };
  return {
    step: (): void => {
      const cold = uni.uSeason.value.x > 0.5;
      if (!late && cold === last.cold && Math.hypot(me.x - last.x, me.y - last.y) < MOVED) return;
      last = { x: me.x, y: me.y, cold };
      late = false;
      const a = Math.floor(me.x / CELL),
        b = Math.floor(me.y / CELL),
        near: Cover[] = [];
      for (let i = a - 1; i <= a + 1; i += 1)
        for (let j = b - 1; j <= b + 1; j += 1)
          for (const c of rows[name(i, j)] ?? []) if (Math.hypot(c[0] - me.x, c[1] - me.y) < SEEN + MOVED) near.push(c);
      let k = 0;
      for (const c of near) {
        if (k === MOST) break;
        if (lay(c, k)) k += 1;
        else late = true;
      }
      mesh.count = k;
      mesh.visible = k > 0;
      mesh.instanceMatrix.needsUpdate = true;
      marks.needsUpdate = true;
      breath(near);
    },
    mesh,
  };
};
