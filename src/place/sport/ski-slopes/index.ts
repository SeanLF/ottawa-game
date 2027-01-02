import * as THREE from "three";
import { attribute, float, fwidth, mix, mx_noise_float, smoothstep, uniform, varying, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { skiSnow } from "../../../base/contracts/surfaces.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { world } from "../../../base/core/world-settings.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { snowCover } from "../../../base/drawing/shader-nodes/weather-shader.ts";
import { skies } from "../../nature/sky/live-sky.ts";
import { covered, finer, near, type Piste, pieces, sideways, unpacked } from "./piste-data.ts";
import { rollers } from "./roller-skaters.ts";
import { skiers } from "./skiers.ts";
import { rolls } from "./slope-movement.ts";

const REACH = 320,
  MOVED = 60,
  HALF = 1.9,
  LIFT = 0.055,
  STANDS = LIFT + 0.015,
  ACROSS = 4;
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const season = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const { x, y, z, w } = uSeason.value;
  self.value.set(x, y, z, w);
});
export const pisteSkin = (): Surface =>
  Object.assign(
    new Surface("piste", () => {
      const lane = varying(attribute<"vec2">("lane", "vec2")) as unknown as V2,
        kind = varying(attribute<"vec2">("kind", "vec2")) as unknown as V2,
        x = lane.x,
        noise = mx_noise_float(lane.mul(1.7)).mul(0.5).add(0.5) as unknown as F,
        edge = float(1).sub(smoothstep(1.62, 1.86, x.abs().add(noise.sub(0.5).mul(0.18)))) as unknown as F,
        fine = float(1).sub(smoothstep(0.02, 0.09, fwidth(x))) as unknown as F,
        ridge = float(0.5).add(float(0.5).mul(x.mul(168).sin())) as unknown as F,
        side = x.add(1.08).sub(0.115).abs().min(x.add(1.08).add(0.115).abs()) as unknown as F,
        soft1 = fwidth(x).add(0.006) as unknown as F,
        groove = kind.x.mul(
          float(1).sub(smoothstep(float(0.032).sub(soft1), float(0.032).add(soft1), side)),
        ) as unknown as F,
        bed = kind.x.mul(float(1).sub(smoothstep(0.26, 0.3, x.add(1.08).abs()))) as unknown as F,
        grain = mx_noise_float(lane.mul(vec2(2, 0.35)))
          .mul(0.5)
          .add(0.5) as unknown as F,
        colour = mix(vec3(0.7, 0.75, 0.82), vec3(0.8, 0.84, 0.89), grain)
          .mul(mix(float(1), float(0.9).add(ridge.mul(0.13)), fine.mul(kind.y).mul(float(1).sub(bed)) as unknown as F))
          .mul(float(1).sub(groove.mul(0.34))) as unknown as V3,
        alpha = edge.mul(0.86).mul(snowCover("piste", season.x)) as unknown as F;
      return { look: "snow", pixel: colour, rough: float(0.75), hole: alpha };
    }),
    {
      transparent: true,
      depthWrite: false,
      alphaTest: 0.0001,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -4,
    },
  );
const lines = (name: string): Promise<Piste[]> =>
  fetch(`/models/${name}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`${name}.json ${r.status}`);
      return r.json();
    })
    .then(unpacked);
type Height = (x: number, y: number) => number | null;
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
export const ribbon = (
  all: readonly Piste[],
  x: number,
  y: number,
  height: Height,
  on: ReturnType<typeof covered>,
): { geometry: THREE.BufferGeometry; holes: number } => {
  const at: number[] = [],
    up: number[] = [],
    lane: number[] = [],
    kind: number[] = [],
    index: number[] = [];
  let holes = 0;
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
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("lane", new THREE.Float32BufferAttribute(lane, 2))
    .setAttribute("kind", new THREE.Float32BufferAttribute(kind, 2))
    .setIndex(index);
  return { geometry, holes };
};
export const pistes = async (scene: THREE.Scene, height: Height) => {
  const [all, paved] = await Promise.all([lines("pistes"), lines("rolls")]),
    onSkis = awaited(all, () => skiers(scene, all, height, STANDS)),
    onWheels = awaited(paved, () => rollers(scene, paved, height));
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), pisteSkin());
  const on = covered(HALF);
  let x = Infinity,
    y = Infinity,
    holes = 0;
  Object.assign(mesh, { name: "pistes", receiveShadow: true, visible: false, renderOrder: 3 });
  scene.add(mesh);
  const build = (): void => {
    const laid = ribbon(all, x, y, height, on);
    holes = laid.holes;
    mesh.geometry.dispose();
    mesh.geometry = laid.geometry;
    mesh.visible = laid.geometry.index!.count > 0;
  };
  let waited = 0;
  return {
    over: (px: number, py: number): number => (mesh.visible && on.has(px, py) ? STANDS : 0),
    step: (dt: number): void => {
      const lies = skiSnow(uni.uSeason.value.x),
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
