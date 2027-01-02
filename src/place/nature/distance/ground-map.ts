import * as THREE from "three";
import { into } from "../../../base/drawing/shader-nodes/offscreen-render.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";
import type { Afar } from "../../buildings/old-town/distant-view.ts";
import { GROUND, type Piece, UNIT } from "./far-tiles.ts";
import { paster } from "./height-paster.ts";
import { cover, dot, frame, full, OLDER, range, stroke, then as thenShare, wipe, wood } from "./map-strokes.ts";

const HALVES = [1024, 4096, 16384];
const SIZE = spare ? tablet.farPlanSize : 2048,
  COARSE = spare ? tablet.farPlanCoarse : 1024,
  STEP = spare ? tablet.farHighStep : 16,
  STRIDES = [128, 512, 2048],
  RESTS = [0.1, 0.6, 2.5],
  WORDS = 2;
export const REGION = { x: -26624, y: -24576, w: 53248, h: 45056 },
  LEVEL = 80;

const quad = new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], WORDS),
  corners = [0, 1, 2, 0, 2, 3];
const SPOT: [string, number, number][] = [
  ["position", 2, 0],
  ["kind", 2, 2],
];
const shape = (
  parts: [
    name: string,
    data: Uint16Array | Uint8Array | Float32Array,
    stride: number,
    views: [name: string, size: number, at: number][],
    unit: boolean,
  ][],
  many: boolean,
): THREE.InstancedBufferGeometry | THREE.BufferGeometry => {
  const g = many ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  if (many) {
    g.setAttribute("position", quad);
    g.setIndex(corners);
  }
  for (const [, data, stride, views, unit] of parts) {
    const all = many ? new THREE.InstancedInterleavedBuffer(data, stride) : new THREE.InterleavedBuffer(data, stride);
    for (const [name, size, at] of views)
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(all, size, at, unit));
  }
  const count = parts[0][1].length / parts[0][2];
  if (g instanceof THREE.InstancedBufferGeometry) g.instanceCount = count;
  else g.setDrawRange(0, count);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
};
const inks = { stroke: stroke(), full: full(), cover: cover(), dot: dot(), wipe: wipe() };
interface Drawn {
  piece: Piece;
  middle: THREE.Vector2;
  meshes: Partial<Record<"marks" | "hard" | "land" | "trees" | "wood" | "clean" | "blank", THREE.Mesh>>;
}
export const plan = (renderer: THREE.WebGLRenderer, wide: { half: number; map: THREE.Texture }) => {
  const target = (size: number): THREE.WebGLArrayRenderTarget => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, HALVES.length, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: spare ? tablet.anisotropy : 8,
    });
    renderer.initRenderTarget(t);
    return t;
  };
  const edges = target(SIZE),
    land = target(COARSE),
    eye = new THREE.OrthographicCamera(),
    hardly = new THREE.Scene(),
    softly = new THREE.Scene(),
    drawn = new Map<Piece, Drawn>();
  const high = new THREE.RenderTarget(REGION.w / STEP, REGION.h / STEP, {
      type: THREE.HalfFloatType,
      format: THREE.RedFormat,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    }),
    sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", quad).setIndex(corners)),
    onto = paster();
  sheet.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const paste = (from: THREE.Texture, [x, y, w, h]: readonly number[], part = [0, 0, 1, 1]): void =>
    onto(high, from, [(x - REGION.x) / REGION.w, (y - REGION.y) / REGION.h, w / REGION.w, h / REGION.h], part);
  const whole = 2 * wide.half;
  paste(
    wide.map,
    [REGION.x, REGION.y, REGION.w, REGION.h],
    [REGION.x / whole + 0.5, REGION.y / whole + 0.5, REGION.w / whole, REGION.h / whole],
  );
  const middles = HALVES.map(() => new THREE.Vector2(1e9, 1e9)),
    stale = HALVES.map(() => true),
    uniforms = {
      high: { value: high.texture },
      plans: { value: edges.texture },
      lands: { value: land.texture },
      uWin: { value: HALVES.map((h) => new THREE.Vector3(1e9, 1e9, h)) },
    };
  hardly.matrixWorldAutoUpdate = softly.matrixWorldAutoUpdate = false;
  const put = (
    scene: THREE.Scene,
    g: THREE.BufferGeometry,
    m: THREE.Material,
    { x, y }: { x: number; y: number },
    order: number,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, 0);
    mesh.scale.setScalar(1 / UNIT);
    mesh.updateMatrixWorld(true);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const inside = ({ middle, piece }: Drawn, x: number, y: number, h: number): boolean =>
    Math.max(Math.abs(middle.x - x), Math.abs(middle.y - y)) < h + piece.side / 2 + 64;
  const lay = (p: Piece, heights: Float32Array): void => {
    const tile = new THREE.DataTexture(heights, GROUND, GROUND, THREE.RedFormat, THREE.FloatType);
    tile.needsUpdate = true;
    paste(tile, [p.a * p.side, p.b * p.side, p.side, p.side]);
    tile.dispose();
  };
  let older: THREE.Mesh[] | null = null;
  const turn = (then: Afar | null): void => {
    const kinds = (rows: Float32Array, width: number, at: number): Float32Array =>
        rows.map((v, k) => (k % width === at ? v + OLDER : v)),
      whole = { x: 0, y: 0 };
    if (then && !older) {
      older = [
        put(
          hardly,
          shape(
            [
              [
                "line",
                kinds(then.lines, 6, 5),
                6,
                [
                  ["line", 4, 0],
                  ["kind", 2, 4],
                ],
                false,
              ],
            ],
            true,
          ),
          stroke(),
          whole,
          8,
        ),
        put(hardly, shape([["spot", kinds(then.hard, 4, 2), 4, SPOT, false]], false), full(), whole, 9),
      ];
      for (const m of older) {
        m.scale.setScalar(1);
        m.updateMatrixWorld(true);
      }
    }
    for (const m of older ?? []) m.visible = then !== null;
    thenShare.value = Number(then !== null);
    stale.fill(true);
  };
  const add = (p: Piece, high1 = p.high): void => {
    const near = p.kind === "near",
      first = near ? 4 : 0,
      half = p.side / 2,
      middle = new THREE.Vector2(p.a * p.side + half, p.b * p.side + half),
      meshes: Drawn["meshes"] = {};
    if (near) {
      meshes.clean = put(hardly, sheet.geometry, inks.wipe, p, 3);
      meshes.blank = put(softly, sheet.geometry, inks.wipe, p, 3);
    }
    if (p.lines.length)
      meshes.marks = put(
        hardly,
        shape(
          [
            [
              "line",
              p.lines,
              6,
              [
                ["line", 4, 0],
                ["kind", 2, 4],
              ],
              false,
            ],
          ],
          true,
        ),
        inks.stroke,
        p,
        first + 1,
      );
    if (p.hard.length)
      meshes.hard = put(hardly, shape([["spot", p.hard, 4, SPOT, false]], false), inks.full, p, first + 2);
    if (p.land.length)
      meshes.land = put(
        softly,
        shape(
          [
            ["spot", p.land, 2, [["position", 2, 0]], false],
            ["tone", p.tones, 4, [["tone", 4, 0]], true],
          ],
          false,
        ),
        inks.cover,
        p,
        first + 1,
      );
    if (p.trees.length)
      meshes.trees = put(softly, shape([["tree", p.trees, 4, [["tree", 4, 0]], false]], true), inks.dot, p, first + 2);
    if (p.crowns.length) {
      const { made, map } = wood(p.crowns, p.side);
      meshes.wood = put(softly, sheet.geometry, made, p, first + 3);
      made.addEventListener("dispose", () => map.dispose());
    }
    const one = { piece: p, middle, meshes };
    drawn.set(p, one);
    if (near) lay(p, high1);
    HALVES.forEach((h, k) => {
      if ((k < 2 || !near) && inside(one, middles[k].x, middles[k].y, h)) stale[k] = true;
    });
  };
  const drop = (p: Piece): void => {
    const { marks, hard, land: soil, trees, wood: crowns, clean, blank } = drawn.get(p)?.meshes ?? {};
    for (const m of [marks, hard, soil, trees]) {
      m?.removeFromParent();
      m?.geometry.dispose();
    }
    for (const m of [clean, blank, crowns]) m?.removeFromParent();
    if (crowns) (crowns.material as THREE.Material).dispose();
    drawn.delete(p);
  };
  const draw = (k: number): void => {
    const { x, y } = middles[k],
      h = HALVES[k];
    frame.value.set(x, y, h);
    range.value = (4 * 2 * h) / SIZE;
    for (const one of drawn.values()) {
      const { marks } = one.meshes,
        on = (k < 2 || one.piece.kind === "wide") && inside(one, x, y, h);
      for (const m of Object.values(one.meshes)) m.visible = on;
      if (marks)
        (marks.geometry as THREE.InstancedBufferGeometry).instanceCount = k
          ? one.piece.streets
          : one.piece.lines.length / 6;
    }
    into(edges, hardly, eye, true, k);
    into(land, softly, eye, true, k);
    uniforms.uWin.value[k].set(x, y, h);
  };
  const last = HALVES.map(() => -1e9);
  const step = (x: number, y: number, now: number): void => {
    middles.forEach((m, k) => {
      const s = STRIDES[k],
        a = Math.round(x / s) * s,
        b = Math.round(y / s) * s;
      if (Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) > s) {
        m.set(a, b);
        stale[k] = true;
        last[k] = -1e9;
      }
    });
    const k = stale.findIndex((old, n) => old && now - last[n] > RESTS[n]);
    if (k < 0) return;
    last[k] = now;
    stale[k] = false;
    draw(k);
  };
  return { uniforms, add, drop, lay, turn, step, settled: () => !stale[0] };
};
