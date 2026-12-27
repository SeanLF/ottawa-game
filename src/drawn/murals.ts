import * as THREE from "three";
import type { Block } from "../city/block";
import { me, patch } from "../core/core";
import { packed } from "../packed/packed";
import { low, styleAt } from "../design/compose";
import { styles } from "../design/styles";
import { WOOD } from "../design/wood.glsl";
import { type Mural, muralOn, paintingOn, type Picture } from "./gables.ts";

interface Panel extends Mural {
  wood: number;
}
const MOST = 48,
  AGAIN = 0.5,
  SHEET = "/models/drawn-murals-1",
  PACKED = "models-drawn-murals-1";
/** The neighbours' paintings on blind walls, one draw call for all. They come and go with the fronts of their block. */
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
  const stuff = patch(
    new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.88 }),
    "mural",
    "attribute vec4 cell; attribute vec3 metres; attribute vec4 rect; varying vec2 vWall; varying vec4 vRect; varying vec3 vSpot;",
    "vRect = rect; vWall = uv * metres.xy; vMapUv = cell.xy + (vWall - rect.xy) / rect.zw * cell.zw; vSpot = vec3(instanceMatrix[3].x, -instanceMatrix[3].z, metres.z);",
    `varying vec2 vWall; varying vec4 vRect; varying vec3 vSpot; ${WOOD}`,
    {
      map_fragment: `if (dreamAt(vSpot.xy) < 0.6) discard; vec2 inn = vWall - vRect.xy; float seed = dot(vSpot.xy, vec2(0.37, 0.71)), rim = min(min(inn.x, vRect.z - inn.x), min(inn.y, vRect.w - inn.y)) - 0.02 - 0.10 * noise2(vWall * 5.0 + seed) - 0.05 * noise2(vWall * 23.0), paint = smoothstep(-0.006, 0.006, rim); vec3 wood = wood1(vSpot.z) * 0.92;
diffuseColor.rgb = mix(wood, diffuseColor.rgb, paint * (1.0 - 0.5 * smoothstep(0.72, 0.9, noise2(vWall * vec2(1.3, 17.0) + seed)) * smoothstep(2.0, 0.3, inn.y)));
float board = vWall.y / 0.17, fine = 1.0 - smoothstep(0.04, 0.3, fwidth(board)), seam = 1.0 - smoothstep(0.02, 0.09, min(fract(board), 1.0 - fract(board))); diffuseColor.rgb *= (0.92 + 0.12 * hash1(floor(board) + floor(seed))) * (1.0 - 0.42 * seam * fine) * (0.94 + 0.12 * noise2(vWall * vec2(2.2, 46.0)) * fine);`,
    },
  );
  const all = new THREE.InstancedMesh(quad, stuff, MOST),
    known = new Map<string, { fronts: THREE.Group; list: Panel[] }>(),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  Object.assign(all, { name: "murals", frustumCulled: false, receiveShadow: true, count: 0, visible: false });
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
    },
  };
};
