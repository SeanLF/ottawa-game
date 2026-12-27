import * as THREE from "three";
import { me, patch, uni } from "../core/core";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { covered, finer, near, pieces, type Piste, sideways, unpacked } from "./lines.ts";
import { rolls } from "./ride.ts";
import { rollers } from "./rollers";
import { skiers } from "./skiers";

const REACH = 320,
  MOVED = 60,
  HALF = 1.9,
  LIFT = 0.055,
  STANDS = LIFT + 0.015,
  ACROSS = 4,
  LIES = 0.35;
/** Groomed snow: fine ridges for skating, and at the right edge the two grooves of the classic track. */
const GROOMED = `
float wide = abs(vLane.x), edge = 1.0 - smoothstep(1.62, 1.86, wide + (noise2(vLane * 1.7) - 0.5) * 0.18), fine = 1.0 - smoothstep(0.02, 0.09, fwidth(vLane.x));
float ridge = 0.5 + 0.5 * sin(vLane.x * 168.0), side = min(abs(vLane.x + 1.08 - 0.115), abs(vLane.x + 1.08 + 0.115)), soft1 = fwidth(vLane.x) + 0.006, groove = vKind.x * (1.0 - smoothstep(0.032 - soft1, 0.032 + soft1, side)), bed = vKind.x * (1.0 - smoothstep(0.26, 0.3, abs(vLane.x + 1.08)));
diffuseColor.rgb = mix(vec3(0.70, 0.75, 0.82), vec3(0.80, 0.84, 0.89), noise2(vLane * vec2(2.0, 0.35)));
diffuseColor.rgb *= mix(1.0, 0.90 + 0.13 * ridge, fine * vKind.y * (1.0 - bed)); diffuseColor.rgb *= 1.0 - 0.34 * groove;
diffuseColor.a = edge * 0.86 * smoothstep(0.35, 0.6, uSeason.x); ploughed = 1.0;`;
const lines = (name: string): Promise<Piste[]> =>
  fetch(`/models/${name}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`${name}.json ${r.status}`);
      return r.json();
    })
    .then(unpacked);
type Height = (x: number, y: number) => number | null;
/** Loads people for these lines when the player first comes near one of them in their season. */
const awaited = (all: readonly Piste[], load: () => Promise<(dt: number, out: boolean) => void>) => {
  let asked = false,
    go: ((dt: number, out: boolean) => void) | null = null;
  return (dt: number, out: boolean): void => {
    go?.(dt, out);
    if (asked || !out || !all.some((p) => near(p, me.x, me.y, REACH))) return;
    asked = true;
    load()
      .then((step) => {
        go = step;
      })
      .catch((e: unknown) => {
        console.warn("nobody on this path", String(e));
      });
  };
};
/** Groomed ski trails with skiers while snow lies, and roller bladers on the paved paths from May to October. */
export const pistes = async (scene: THREE.Scene, height: Height) => {
  const [all, paved] = await Promise.all([lines("pistes"), lines("rolls")]),
    onSkis = awaited(all, () => skiers(scene, all, height, STANDS)),
    onWheels = awaited(paved, () => rollers(scene, paved, height));
  const look = patch(
      new THREE.MeshStandardMaterial({
        roughness: 0.75,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -4,
      }),
      "piste",
      "attribute vec2 lane; attribute vec2 kind; varying vec2 vLane; varying vec2 vKind;",
      "vLane = lane; vKind = kind;",
      "varying vec2 vLane; varying vec2 vKind;",
      { color_fragment: GROOMED },
    ),
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), look);
  const on = covered(HALF);
  let x = Infinity,
    y = Infinity,
    holes = 0;
  Object.assign(mesh, { name: "pistes", receiveShadow: true, frustumCulled: false, visible: false, renderOrder: 3 });
  scene.add(mesh);
  const build = (): void => {
    const at: number[] = [],
      up: number[] = [],
      lane: number[] = [],
      kind: number[] = [],
      index: number[] = [];
    holes = 0;
    on.clear();
    for (const p of all)
      if (near(p, x, y, REACH))
        for (const rough of pieces(p, x, y, REACH)) {
          const run = finer(rough, 2),
            side = sideways(run);
          let far = 0;
          run.forEach(([px, py], k) => {
            const base = at.length / 3;
            if (k) {
              far += Math.hypot(px - run[k - 1][0], py - run[k - 1][1]);
              on.add(run[k - 1], [px, py]);
            }
            for (let q = 0; q <= ACROSS; q += 1) {
              const off = ((q / ACROSS) * 2 - 1) * HALF,
                ex = px + side[k][0] * off,
                ey = py + side[k][1] * off,
                z = height(ex, ey);
              if (z === null) holes += 1;
              at.push(ex, (z ?? -999) + LIFT, -ey);
              up.push(0, 1, 0);
              lane.push(off, far);
              kind.push(p.classic ? 1 : 0, p.skating ? 1 : 0);
            }
            if (k && at.slice((base - ACROSS - 1) * 3).every((v, n) => n % 3 !== 1 || v > -900))
              for (let q = 0; q < ACROSS; q += 1) {
                const a = base - ACROSS - 1 + q,
                  b = base + q;
                index.push(a, b, a + 1, a + 1, b, b + 1);
              }
          });
        }
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
      .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
      .setAttribute("lane", new THREE.Float32BufferAttribute(lane, 2))
      .setAttribute("kind", new THREE.Float32BufferAttribute(kind, 2))
      .setIndex(index);
    mesh.visible = index.length > 0;
  };
  let waited = 0;
  return {
    /** How much higher one stands on a groomed trail than on the ground. */
    over: (px: number, py: number): number => (mesh.visible && on.has(px, py) ? STANDS : 0),
    step: (dt: number): void => {
      const lies = uni.uSeason.value.x >= LIES,
        { month, hour } = world.get(),
        { rain } = skies();
      onSkis(dt, lies);
      onWheels(dt, rolls({ month, hour, snow: uni.uSeason.value.x, rain }));
      if (!lies) {
        mesh.visible = false;
        x = Infinity;
        return;
      }
      waited += dt;
      if (Math.hypot(me.x - x, me.y - y) < MOVED && !(holes && waited > 2)) return;
      waited = 0;
      x = me.x;
      y = me.y;
      build();
    },
  };
};
