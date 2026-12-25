import * as THREE from "three";
import { me, patch, uni } from "../core";
import { near, pieces, type Piste, sideways, unpacked } from "./lines.ts";
import { skiers } from "./skiers";

const REACH = 320, MOVED = 60, HALF = 1.9, LIFT = 0.05, ACROSS = 4, LIES = 0.35;
/** Groomed snow: fine ridges for skating, and at the right edge the two grooves of the classic track. */
const GROOMED = `
float wide = abs(vLane.x), edge = 1.0 - smoothstep(1.62, 1.86, wide + (noise2(vLane * 1.7) - 0.5) * 0.18), fine = 1.0 - smoothstep(0.02, 0.09, fwidth(vLane.x));
float ridge = 0.5 + 0.5 * sin(vLane.x * 168.0), side = min(abs(vLane.x + 1.08 - 0.115), abs(vLane.x + 1.08 + 0.115)), soft1 = fwidth(vLane.x) + 0.006, groove = vKind.x * (1.0 - smoothstep(0.032 - soft1, 0.032 + soft1, side)), bed = vKind.x * (1.0 - smoothstep(0.26, 0.3, abs(vLane.x + 1.08)));
diffuseColor.rgb = mix(vec3(0.70, 0.75, 0.82), vec3(0.80, 0.84, 0.89), noise2(vLane * vec2(2.0, 0.35)));
diffuseColor.rgb *= mix(1.0, 0.90 + 0.13 * ridge, fine * vKind.y * (1.0 - bed)); diffuseColor.rgb *= 1.0 - 0.34 * groove;
diffuseColor.a = edge * 0.86 * smoothstep(0.35, 0.6, uSeason.x); ploughed = 1.0;`;
export const pistes = async (scene: THREE.Scene, height: (x: number, y: number) => number | null) => {
  const all: Piste[] = await fetch("/models/pistes.json").then((r) => { if (!r.ok) throw new Error(`pistes.json ${r.status}`); return r.json(); }).then(unpacked);
  const look = patch(new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), "piste", "attribute vec2 lane; attribute vec2 kind; varying vec2 vLane; varying vec2 vKind;", "vLane = lane; vKind = kind;", "varying vec2 vLane; varying vec2 vKind;", { color_fragment: GROOMED }), mesh = new THREE.Mesh(new THREE.BufferGeometry(), look);
  let x = Infinity, y = Infinity, holes = 0;
  Object.assign(mesh, { name: "pistes", receiveShadow: true, frustumCulled: false, visible: false, renderOrder: 3 });
  scene.add(mesh);
  const build = (): void => {
    const at: number[] = [], up: number[] = [], lane: number[] = [], kind: number[] = [], index: number[] = [];
    holes = 0;
    for (const p of all) if (near(p, x, y, REACH)) for (const run of pieces(p, x, y, REACH)) {
      const side = sideways(run);
      let far = 0;
      run.forEach(([px, py], k) => {
        const base = at.length / 3;
        if (k) far += Math.hypot(px - run[k - 1][0], py - run[k - 1][1]);
        for (let q = 0; q <= ACROSS; q += 1) { const off = (q / ACROSS * 2 - 1) * HALF, ex = px + side[k][0] * off, ey = py + side[k][1] * off, z = height(ex, ey); if (z === null) holes += 1; at.push(ex, (z ?? -999) + LIFT, -ey); up.push(0, 1, 0); lane.push(off, far); kind.push(p.classic ? 1 : 0, p.skating ? 1 : 0); }
        if (k && at.slice((base - ACROSS - 1) * 3).every((v, n) => n % 3 !== 1 || v > -900)) for (let q = 0; q < ACROSS; q += 1) { const a = base - ACROSS - 1 + q, b = base + q; index.push(a, b, a + 1, a + 1, b, b + 1); }
      });
    }
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(up, 3)).setAttribute("lane", new THREE.Float32BufferAttribute(lane, 2)).setAttribute("kind", new THREE.Float32BufferAttribute(kind, 2)).setIndex(index);
    mesh.visible = index.length > 0;
  };
  let waited = 0, asked = false, folk: Awaited<ReturnType<typeof skiers>> | null = null;
  const people = (): void => {
    if (asked || !all.some((p) => p.classic && near(p, me.x, me.y, REACH))) return;
    asked = true;
    skiers(scene, all, height).then((step) => { folk = step; }).catch((e: unknown) => { console.warn("no skiers", String(e)); });
  };
  return {
    all,
    step: (dt: number): void => {
      const lies = uni.uSeason.value.x >= LIES;
      folk?.(dt, uni.uT.value, lies);
      if (!lies) { mesh.visible = false; x = Infinity; return; }
      people();
      waited += dt;
      if (Math.hypot(me.x - x, me.y - y) < MOVED && !(holes && waited > 2)) return;
      waited = 0;
      x = me.x;
      y = me.y;
      build();
    },
  };
};
