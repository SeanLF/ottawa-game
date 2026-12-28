import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  abs,
  attribute,
  clamp,
  float,
  max,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  renderGroup,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { type Held, hold } from "../draw/batch";
import { CELL, me, name, uni } from "../core/core";
import { blend } from "../draw/wave";
import { spare, tablet } from "../detail/settings";
import { type Field, heightIn } from "./field";
import { inLine } from "./line";
import { links } from "./links";
import type { Ask, Broken, Plan, Roof } from "./roofplan";
import { styles } from "./styles";
import { Surface } from "../draw/blocks/surface.ts";

interface Roofed {
  i: number;
  j: number;
  own: number[];
  held?: Held[];
  gone?: boolean;
  roof?: Roof | null;
}
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const wave = uniform(uni.uWave.value as unknown as THREE.Vector4).setGroup(renderGroup),
  near = uniform(new THREE.Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const n = uni.uNear.value;
      self.value.set(n.x, n.y, n.z, n.w);
    }),
  clock = uniform(0)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      self.value = uni.uT.value;
    }),
  here = uniform(uni.uMe.value as unknown as THREE.Vector3).setGroup(renderGroup),
  shape = () => {
    const face = attribute<"vec4">("face", "vec4") as unknown as V4,
      kind = attribute<"vec4">("kind", "vec4") as unknown as V4,
      mid = attribute<"vec2">("mid", "vec2") as unknown as V2,
      h = face.z,
      low = h.sub(max(h.sub(13.2), 0).mul(0.8)),
      raw = clamp(wave.z.sub(mid.distance(wave.xy)).div(blend), 0, 1) as unknown as F,
      smooth = raw.mul(raw).mul(raw.mul(-2).add(3)),
      dream = wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as unknown as F,
      nw = clamp(near.z.sub(mid.distance(near.xy)).div(near.w), 0, 1) as unknown as F,
      nb = nw.mul(nw).mul(nw.mul(-2).add(3)),
      t = clamp(clock.sub(kind.w).sub(mid.distance(here.xy).mul(0.0025)).div(1.1), 0, 1) as unknown as F,
      grown = t.oneMinus().pow(3).oneMinus(),
      up = near.z.lessThan(100000).select(nb, grown),
      at = positionGeometry.add(vec3(0, mix(h, low, dream).mul(up).add(face.w.mul(dream).mul(grown)), 0)),
      hidden = max(step(dream, 0.02), step(up, 0));
    return { at: mix(at, vec3(0, -900, 0), hidden) as unknown as V3, up: normalGeometry };
  },
  shakeTone = (tone: F): V3 =>
    mix(
      mix(vec3(0.35, 0.215, 0.125), vec3(0.4, 0.33, 0.25), step(0.5, tone)),
      mix(vec3(0.2, 0.155, 0.125), vec3(0.41, 0.275, 0.155), step(2.5, tone)),
      step(1.5, tone),
    ) as unknown as V3,
  woodTone = (tone: F): V3 =>
    mix(
      mix(
        mix(vec3(0.52, 0.3, 0.13), vec3(0.4, 0.2, 0.1), step(0.5, tone)),
        mix(vec3(0.58, 0.44, 0.27), vec3(0.36, 0.33, 0.29), step(2.5, tone)),
        step(1.5, tone),
      ),
      mix(vec3(0.115, 0.092, 0.075), vec3(0.33, 0.085, 0.05), step(4.5, tone)),
      step(3.5, tone),
    ) as unknown as V3,
  roofSkin = new Surface(
    "pitched",
    () => {
      const face = varying(attribute<"vec4">("face", "vec4")) as unknown as V4,
        kind = varying(attribute<"vec4">("kind", "vec4")) as unknown as V4,
        q = face.xy,
        slot = kind.y,
        tone = kind.z,
        row = q.y.div(0.24).floor(),
        up = q.y.div(0.24).fract(),
        wobble = mx_noise_float(q.mul(1.7)).mul(0.22).add(0.9) as unknown as F,
        shake = shakeTone(tone)
          .mul(mix(0.78, 1.16, mx_noise_float(vec2(row, 3)).mul(0.5).add(0.5)))
          .mul(mix(0.9, 1.08, up))
          .mul(wobble),
        green = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), mx_noise_float(q.mul(0.7)).mul(0.5).add(0.5)).mul(
          wobble,
        ),
        grain = mx_noise_float(vec2(q.x.mul(14), q.y.mul(1.3)).add(kind.x))
          .mul(0.4)
          .add(0.8),
        board = mix(woodTone(tone), vec3(0.1, 0.1, 0.11), step(8.5, tone)).mul(grain),
        cell = q.fract(),
        edge = max(abs(cell.x.sub(0.5)), abs(cell.y.sub(0.5))),
        rim = smoothstep(0.45, 0.49, edge),
        panel = mix(vec3(0.016, 0.026, 0.055), vec3(0.2, 0.2, 0.205), rim),
        colour = slot
          .lessThan(0.5)
          .select(shake, slot.lessThan(1.5).select(green, slot.lessThan(3.5).select(board, panel))),
        rough = slot.lessThan(0.5).select(float(0.92), slot.lessThan(3.5).select(float(0.85), float(0.28)));
      return { look: "pitched" as const, pixel: colour, rough, shape };
    },
    THREE.DoubleSide,
  );

const plans = new Map<string, Roof>();
let count = 0;
const ask = inLine<Ask, Plan>({
  silent: 10_000,
  tries: 2,
  rest: spare ? tablet.workerRestMs : 8000,
  tell: (key, why) => console.warn("no roofs in block", key, why),
  hire: (says, breaks) => {
    const worker = new Worker(new URL("./roof.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Plan | Broken>) => {
      if ("broke" in data) breaks(data.broke);
      else says(data);
    });
    worker.addEventListener("error", (e) => {
      breaks(e.message || "the planner did not load");
    });
    return {
      give: (what) => {
        worker.postMessage(what);
      },
      end: () => {
        worker.terminate();
      },
    };
  },
});
export const roofsUp = () => count;
export const roofs = async (
  scene: THREE.Scene,
  tile: Roofed,
  data: Pick<Ask, "walls" | "roofs" | "links">,
  seed: (own: number) => number,
  skip: (id: number) => boolean,
) => {
  const key = `${tile.i},${tile.j}`,
    made = await ask({
      key,
      ...data,
      seeds: Float64Array.from(tile.own, (_, k) => seed(k)),
      skip: Uint8Array.from(tile.own, (id) => (skip(id) ? 1 : 0)),
      styles: styles.map(({ timber, eave }) => ({ timber, eave })),
    });
  if (tile.gone) return;
  if (!made) {
    tile.roof = null;
    return;
  }
  const { at, normal, face, kind, mid, index, ...roof } = made;
  tile.roof = roof;
  plans.set(key, roof);
  count += 1;
  if (roof.links.length) tile.held?.push(...links(scene, roof.links, uni.uT.value));
  if (!index.length) return;
  for (let k = 3; k < kind.length; k += 4) kind[k] = uni.uT.value;
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [
    ["position", at, 3],
    ["normal", normal, 3],
    ["face", face, 4],
    ["kind", kind, 4],
    ["mid", mid, 2],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(list, n));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 40;
  const m = new THREE.Mesh(g, roofSkin);
  m.castShadow = m.receiveShadow = true;
  tile.held?.push(hold(scene, m));
};
export const forgetRoofs = (tile: Roofed) => {
  plans.delete(`${tile.i},${tile.j}`);
};
export const roofHeight = (x: number, y: number, dream = !!me.dream): number | null => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL);
  let best: number | null = null;
  for (let a = i - 1; a <= i + 1; a += 1)
    for (let b = j - 1; b <= j + 1; b += 1) {
      const p = plans.get(name(a, b)),
        f: Field | undefined = dream ? p?.dream : p?.today,
        z = f ? heightIn(f, x, y) : null;
      if (z !== null && (best === null || z > best)) best = z;
    }
  return best;
};
