import * as THREE from "three";
import { cityOf } from "../../../base/city-styles/city.ts";
import { family, type Variant } from "../../../base/contracts/material-looks.ts";
import { CELL, me, stands } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { meshesIn } from "../../../base/drawing/bundle-eligibility.ts";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { resting } from "../../../base/drawing/idle-worker-pool.ts";
import { pixels } from "../../../base/drawing/pixels.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { workerRest } from "../../../base/quality/settings.ts";
import type { Block } from "../city-blocks/block.ts";
import { liftRule } from "./kerb-height.ts";
import type { Asked, Made, Shape } from "./kerbs.worker.ts";
import { dropLift, putLift, setLiftActive } from "./lift-plates.ts";

interface Held {
  block: Block;
  turn: number;
  group: THREE.Group;
}

const CROSSINGS = new Set([5, 6]),
  VERGE = 0.2,
  SHORT = 65536;

const around = (block: Block, blocks: Map<string, Block>): Block[] =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => blocks.get(`${block.i + dx},${block.j + dy}`) ?? []));

const crossingsOf = (near: Block[]): Float32Array => {
  const out: number[] = [];
  for (const { i, j, marks } of near)
    for (const mark of marks?.filter((m) => CROSSINGS.has(m.kind)) ?? [])
      for (let k = 1; k < mark.at.length; k += 1)
        out.push(
          i * CELL + mark.at[k - 1][0],
          j * CELL + mark.at[k - 1][1],
          i * CELL + mark.at[k][0],
          j * CELL + mark.at[k][1],
          mark.wide / 2,
        );
  return new Float32Array(out);
};

const tracksOf = (near: Block[]): Float32Array => {
  const out: number[] = [];
  for (const { tracks } of near)
    for (let k = 0; tracks && k < tracks.length; k += 10)
      out.push(tracks[k], tracks[k + 1], tracks[k + 2], tracks[k + 3], tracks[k + 4] / 2 + VERGE);
  return new Float32Array(out);
};

const concrete = (pattern: Variant<"paving">, color: number): THREE.MeshStandardMaterial =>
  named(
    family("paving", pattern),
    new THREE.MeshStandardMaterial({
      color,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );

const buildMesh = (shape: Shape, material: THREE.Material): THREE.Mesh => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(shape.positions, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(shape.uvs, 2));
  g.setIndex(
    new THREE.BufferAttribute(
      shape.positions.length / 3 < SHORT ? new Uint16Array(shape.index) : new Uint32Array(shape.index),
      1,
    ),
  );
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(oneCopy(g), material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  return mesh;
};

const asking = async (block: Block, blocks: Map<string, Block>, key: string, turn: number) => {
  const [drive, pave] = await Promise.all([
    pixels(block.pictures.drive, { flip: false, red: true }),
    block.pictures.pave ? pixels(block.pictures.pave, { flip: false, red: true }) : null,
  ]);
  const ground = block.ground.slice(),
    near = around(block, blocks),
    crossings = crossingsOf(near),
    tracks = tracksOf(near),
    asked: Asked = {
      key,
      turn,
      x0: block.i * CELL,
      y0: block.j * CELL,
      span: CELL,
      n: block.n,
      ground,
      drive,
      pave,
      kerb: block.kerb,
      crossings,
      tracks,
    };
  const transfer: Transferable[] = [ground.buffer, drive.data.buffer, crossings.buffer, tracks.buffer];
  if (pave) transfer.push(pave.data.buffer);
  return { asked, transfer };
};

const nearest = (blocks: Map<string, Block>, held: Map<string, Held>): [string, Block] | null => {
  let next: [string, Block] | null = null,
    far = liftRule.near;
  for (const [key, b] of blocks) {
    const d = Math.hypot((b.i + 0.5) * CELL - me.x, (b.j + 0.5) * CELL - me.y);
    if (!b.gone && !held.has(key) && d <= far) {
      far = d;
      next = [key, b];
    }
  }
  return next;
};

const keeping = (group: THREE.Group) => {
  const held = new Map<string, Held>(),
    slab = concrete("slab", 0x8a8782),
    flags = concrete("flags", 0xd6d2ca),
    stone = concrete("stone", 0xb0ada5);
  let walk: THREE.Material = slab;
  const drop = (key: string, s: Held): void => {
    s.group.removeFromParent();
    for (const m of meshesIn(s.group)) m.geometry.dispose();
    dropLift(s.block);
    held.delete(key);
  };
  const take = (data: Made): void => {
    const s = held.get(data.key);
    if (!s || s.turn !== data.turn) return;
    if (s.block.gone) {
      drop(data.key, s);
      return;
    }
    for (const part of data.walks) s.group.add(buildMesh(part, walk));
    if (data.stone) s.group.add(buildMesh(data.stone, stone));
    group.add(stands(s.group, true));
    putLift(s.block, data.plate);
  };
  const wear = (own: THREE.Material): void => {
    if (own === walk) return;
    for (const mesh of meshesIn(group)) if (mesh.material === walk) mesh.material = own;
    walk = own;
  };
  const dress = (flagged: boolean): void => {
    wear(flagged ? flags : slab);
  };
  return { held, drop, take, dress };
};

export const kerbing = (scene: THREE.Scene, blocks: Map<string, Block>) => {
  const group = new THREE.Group();
  group.name = "kerbs";
  scene.add(group);
  const { held, drop, take, dress } = keeping(group),
    work = resting(
      1,
      () => new Worker(new URL("./kerbs.worker.ts", import.meta.url), { type: "module" }),
      workerRest,
      (message) => message ?? "the kerb worker did not load",
    );
  let busy = false,
    turn = 0;
  const answered = (data: Made | string | null, key: string): void => {
    const t0 = performance.now();
    busy = false;
    if (data === null) held.delete(key);
    else if (typeof data === "string") console.warn("no kerbs", data);
    else {
      take(data);
      console.info(
        `kerbs ${data.key}: ${data.walkTris} walk and ${data.stoneTris} stone triangles, main ${(performance.now() - t0).toFixed(1)} ms, worker ${data.ms.toFixed(0)} ms`,
      );
    }
  };
  const ask = async ([key, block]: [string, Block]): Promise<void> => {
    busy = true;
    turn += 1;
    held.set(key, { block, turn, group: new THREE.Group() });
    try {
      const { asked, transfer } = await asking(block, blocks, key, turn);
      answered(await work<Made | string>(asked, transfer), key);
    } catch (e) {
      console.warn("no kerbs", key, String(e));
      busy = false;
    }
  };
  const show = (): void => {
    for (const [key, s] of held) if (s.block.gone || blocks.get(key) !== s.block) drop(key, s);
    const { style } = world.get(),
      on = cityOf(style).sets.kerbs !== "none";
    setLiftActive(on);
    dress(Boolean(cityOf(style).paving?.floor));
    group.visible = on;
    const next = on && !busy ? nearest(blocks, held) : null;
    if (next) void ask(next);
  };
  return { show };
};
