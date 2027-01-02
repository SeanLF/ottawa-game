import * as THREE from "three";
import { way } from "../src/base/core/public-paths.ts";
import { CELL, drain, HALF, me, name, uni } from "../src/base/core/runtime-globals.ts";
import { shell } from "../src/interface/app/city-editing-setup.ts";
import { landmarks } from "../src/place/buildings/building-models/landmarks.ts";
import { houses } from "../src/place/buildings/houses/index.ts";
import { facet } from "../src/place/ground/bridges/ribbon-geometry.ts";
import { aerial, type Block, raise, SHARED } from "../src/place/ground/city-blocks/block.ts";

const MIDDLE = { x: -160, y: 348 },
  REACH = 2,
  AIR = 512,
  LONGEST = 40_000,
  REST = 30,
  SIDE = REACH * 2 + 1;
const round = (x: number, y: number): [number, number][] =>
  Array.from({ length: SIDE * SIDE }, (_, k) => [
    Math.floor(x / CELL) - REACH + (k % SIDE),
    Math.floor(y / CELL) - REACH + Math.floor(k / SIDE),
  ]);
type Marks = Awaited<ReturnType<typeof landmarks>>;
export interface More {
  marks: (i: number, j: number, marks: Marks) => Promise<Marks>;
  step: () => void;
  lacks: () => string[];
}
export interface Area {
  scene: THREE.Scene;
  blocks: Map<string, Block>;
  height: (x: number, y: number) => number;
  models: string[];
  late: string[];
  settle: () => void;
}

export const area = async (
  fine: boolean,
  tell: (text: string) => void,
  middle = MIDDLE,
  begin?: (scene: THREE.Scene, blocks: Map<string, Block>) => More,
): Promise<Area> => {
  const cells = round(middle.x, middle.y),
    inside = ({ mx, my }: { mx: number; my: number }): boolean =>
      cells.some(([i, j]) => Math.floor(mx / CELL) === i && Math.floor(my / CELL) === j);
  const scene = new THREE.Scene(),
    blocks = new Map<string, Block>(),
    { books } = shell(scene, blocks),
    more = begin?.(scene, blocks);
  Object.assign(me, { ...middle, lift: 0, dream: 0, indoors: null });
  uni.uWave.value.set(me.x, me.y, 0, 1);
  uni.uMe.value.set(me.x, me.y, 70);
  const homes = houses(scene, { block: (i, j) => blocks.get(name(i, j)), together: (group) => group });
  const [marks, kinds] = await Promise.all([
    landmarks(scene),
    fetch(way("/kinds")).then((r): Promise<Record<string, number>> => r.json()),
  ]);
  const feed = setInterval(() => {
    drain(24, Infinity);
  }, 4);
  await Promise.all(
    cells.map(async ([i, j]) => {
      const block = await raise(i, j, {
        scene,
        marks: (await more?.marks(i, j, marks)) ?? marks,
        kinds,
        books,
        read: (lot) => homes.draws(lot) && !books.redone(lot.own),
        turn: () => Promise.resolve(),
      });
      blocks.set(name(i, j), block);
      aerial(block, AIR);
    }),
  );
  marks.list.splice(0, marks.list.length, ...marks.list.filter(inside));
  tell("blocks stand");
  const from = performance.now(),
    look = (x: number, y: number) => Math.hypot(x - me.x, y - me.y);
  const lacks = (): string[] => [
    ...marks.list.filter((m) => m.asked.size > 0 && !Object.values(m.made).some((o) => o.visible)).map((m) => m.file),
    ...[...blocks.values()].flatMap((b) =>
      [
        homes.state(b.i, b.j) === "making" ? `houses ${b.i},${b.j}` : [],
        b.roof === undefined ? `roofs ${b.i},${b.j}` : [],
        b.haveAir.value ? [] : `air ${b.i},${b.j}`,
      ].flat(),
    ),
    ...(more?.lacks() ?? []),
  ];
  let calm = 0;
  while (calm < 10 && performance.now() - from < LONGEST) {
    more?.step();
    homes.show(blocks, me.x, me.y);
    marks.show(books.hidden, undefined, { fine, spread: true, look });
    const waits = lacks();
    calm = waits.length ? 0 : calm + 1;
    tell(`waiting for ${waits.length}: ${waits.slice(0, 6).join(", ")}`);
    await new Promise((go) => {
      setTimeout(go, REST);
    });
  }
  for (const b of blocks.values()) {
    b.haveAir.value = 1;
    if (b.low) b.low.visible = false;
    Object.assign(b.grove, { low: null, plot: null, bank: undefined });
  }
  scene.updateMatrixWorld(true);
  const height = (x: number, y: number): number => {
    const i = Math.floor(x / CELL),
      j = Math.floor(y / CELL),
      b = blocks.get(name(i, j));
    return b ? facet(b.ground, b.n, x - i * CELL, y - j * CELL) : 0;
  };
  return {
    scene,
    blocks,
    height,
    models: marks.list.map(
      (m) =>
        `${m.file} ${Object.entries(m.made)
          .filter(([, o]) => o.visible)
          .map(([tag]) => tag)
          .join()}`,
    ),
    late: lacks(),
    settle: () => {
      clearInterval(feed);
      drain(Infinity, Infinity);
    },
  };
};
export const middleOf = ({ i, j }: Pick<Block, "i" | "j">): THREE.Vector3 =>
  new THREE.Vector3(i * CELL + HALF, 0, -(j * CELL + HALF));
export { SHARED };
