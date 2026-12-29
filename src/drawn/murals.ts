import { sineNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  fract,
  fwidth,
  min,
  mix,
  mx_noise_float,
  referenceAttribute,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Block } from "../city/block";
import { me } from "../core/core";
import { Surface } from "../draw/blocks/surface.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import { packed } from "../packed/packed";
import { low, styleAt } from "../design/compose";
import { styles } from "../design/styles";
import { type Mural, muralOn, paintingOn, type Picture } from "./gables.ts";

const woodOf = (k: Node<"float">): Node<"vec3"> =>
  k
    .lessThan(0.5)
    .select(
      vec3(0.52, 0.3, 0.13),
      k
        .lessThan(1.5)
        .select(
          vec3(0.4, 0.2, 0.1),
          k
            .lessThan(2.5)
            .select(
              vec3(0.58, 0.44, 0.27),
              k
                .lessThan(3.5)
                .select(
                  vec3(0.36, 0.33, 0.29),
                  k.lessThan(4.5).select(vec3(0.115, 0.092, 0.075), vec3(0.33, 0.085, 0.05)),
                ),
            ),
        ),
    ) as unknown as Node<"vec3">;
const hash1 = (v: Node<"float">): Node<"float"> => sineNode(v.mul(127.1).add(311.7));
const muralSurface = (sheet: THREE.Texture): Surface =>
  new Surface("mural", () => {
    const cell = attribute<"vec4">("cell", "vec4") as Node<"vec4">,
      metres = attribute<"vec3">("metres", "vec3") as Node<"vec3">,
      rect = attribute<"vec4">("rect", "vec4") as Node<"vec4">,
      at = uv() as Node<"vec2">,
      wall = at.mul(metres.xy) as unknown as Node<"vec2">,
      im = referenceAttribute("instanceMatrix", "mat4") as unknown as { mul: (v: Node<"vec4">) => Node<"vec4"> },
      here = im.mul(vec4(0, 0, 0, 1)) as unknown as Node<"vec4">,
      spot = vec2(here.x, here.z.negate()) as unknown as Node<"vec2">,
      seed = spot.dot(vec2(0.37, 0.71)) as unknown as Node<"float">,
      noise = (p: Node<"vec2">): Node<"float"> => mx_noise_float(p).mul(0.5).add(0.5) as unknown as Node<"float">,
      mapUv = cell.xy.add(wall.sub(rect.xy).div(rect.zw).mul(cell.zw)) as unknown as Node<"vec2">,
      inn = wall.sub(rect.xy) as unknown as Node<"vec2">,
      rim = min(min(inn.x, rect.z.sub(inn.x)), min(inn.y, rect.w.sub(inn.y)))
        .sub(0.02)
        .sub(noise(wall.mul(5).add(seed)).mul(0.1))
        .sub(noise(wall.mul(23)).mul(0.05)) as unknown as Node<"float">,
      paint = smoothstep(-0.006, 0.006, rim) as unknown as Node<"float">,
      wood = woodOf(metres.z).mul(0.92) as unknown as Node<"vec3">,
      peel = smoothstep(0.72, 0.9, noise(wall.mul(vec2(1.3, 17)).add(seed)) as unknown as Node<"float">).mul(
        smoothstep(0.3, 2, inn.y).oneMinus() as unknown as Node<"float">,
      ) as unknown as Node<"float">,
      board = wall.y.div(0.17) as unknown as Node<"float">,
      fine = smoothstep(0.04, 0.3, fwidth(board) as unknown as Node<"float">).oneMinus() as unknown as Node<"float">,
      seam = smoothstep(
        0.02,
        0.09,
        min(fract(board), float(1).sub(fract(board))) as unknown as Node<"float">,
      ).oneMinus() as unknown as Node<"float">,
      base = mix(
        wood,
        texture(sheet, mapUv).rgb as unknown as Node<"vec3">,
        paint.mul(float(1).sub(peel.mul(0.5))),
      ) as unknown as Node<"vec3">,
      grain = hash1(board.floor().add(seed.floor())),
      pixel = base
        .mul(float(0.92).add(grain.mul(0.12)))
        .mul(float(1).sub(seam.mul(fine).mul(0.42)))
        .mul(
          float(0.94).add(
            noise(wall.mul(vec2(2.2, 46)))
              .mul(0.12)
              .mul(fine),
          ),
        ) as unknown as Node<"vec3">;
    return { look: "piece", pixel, rough: float(0.88), hole: step(0.6, dreamAt(spot)) };
  });

interface Panel extends Mural {
  wood: number;
}
const MOST = 48,
  AGAIN = 0.5,
  SHEET = "/models/drawn-murals-1",
  PACKED = "models-drawn-murals-1";
export const murals = async (
  scene: THREE.Scene,
  blocks: ReadonlyMap<string, Block>,
  height: (x: number, y: number) => number | null,
) => {
  const [sheet, pictures] = await Promise.all([
    packed(PACKED, true),
    fetch(`${SHEET}.json`).then((r) => {
      if (!r.ok) throw new Error(`${SHEET} ${r.status}`);
      return r.json() as Promise<Picture[]>;
    }),
  ]);
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    cells = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    sizes = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3),
    rects = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  quad.setAttribute("cell", cells).setAttribute("metres", sizes).setAttribute("rect", rects);
  const stuff = muralSurface(sheet);
  const all = new THREE.InstancedMesh(quad, stuff, MOST),
    known = new Map<string, { fronts: THREE.Group; list: Panel[] }>(),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  Object.assign(all, { name: "murals", receiveShadow: true, count: 0, visible: false });
  scene.add(all);
  let since = AGAIN;
  const found = ({ fronts, roof }: Block): Panel[] =>
    fronts.walls().flatMap((wall) => {
      const id = paintingOn(wall);
      if (!id) return [];
      const { ax, ay, bx, by, ground } = wall,
        n = Math.hypot(bx - ax, by - ay),
        feet = [0.05, 0.5, 0.95].map(
          (t) =>
            height(ax + (bx - ax) * t + ((by - ay) / n) * 0.8, ay + (by - ay) * t - ((bx - ax) / n) * 0.8) ?? ground,
        ),
        one = muralOn({ ...wall, to: roof?.tops[wall.at] ?? low(wall.to) }, id, Math.max(...feet), pictures);
      return one ? [{ ...one, wood: styles[styleAt(wall.seed, 0, 1, styles.length)].timber }] : [];
    });
  return {
    list: () => [...known.values()].flatMap((k) => k.list),
    step: (dt: number): void => {
      all.visible = me.dream > 0 && all.count > 0;
      if ((since += dt) < AGAIN) return;
      since = 0;
      let changed = false;
      for (const [key, had] of known)
        if (blocks.get(key)?.fronts.group !== had.fronts) {
          known.delete(key);
          changed = true;
        }
      for (const [key, tile] of blocks)
        if (tile.fronts.group && !known.has(key)) {
          known.set(key, { fronts: tile.fronts.group, list: found(tile) });
          changed = true;
          break;
        }
      if (!changed) return;
      const list = [...known.values()].flatMap((k) => k.list).slice(0, MOST);
      list.forEach((m, k) => {
        all.setMatrixAt(
          k,
          place.compose(at.set(m.x, m.z, -m.y), turn.setFromAxisAngle(up, m.turn), size.set(m.long, m.tall, 1)),
        );
        cells.setXYZW(k, ...m.at);
        sizes.setXYZ(k, m.long, m.tall, m.wood);
        rects.setXYZW(k, ...m.rect);
      });
      all.count = list.length;
      all.instanceMatrix.needsUpdate = cells.needsUpdate = sizes.needsUpdate = rects.needsUpdate = true;
      all.boundingSphere = null;
    },
  };
};
