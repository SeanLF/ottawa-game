import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Color } from "three";
import { writer } from "../../tools/models/glb.ts";
import { type Builder, builder, KIND } from "./shapes.ts";
import { bareTruck, io, type Shell, shellOf } from "./source.ts";
import { farTruck } from "./works-far.ts";
import { hauls } from "./works-loads.ts";
import { tractor } from "./works-tractor.ts";

interface Place {
  front: number;
  rear: number;
  axles: number[];
  cab: number;
}
interface Haul {
  id: string;
  stretch: number;
  tall: number;
  cab: string;
  body: (b: Builder, place: Place) => void;
  moves?: (place: Place) => Record<number, number[]>;
}
interface Truck {
  id: string;
  front: number;
  rear: number;
  wide: number;
  wheels: [number, number, number, number][];
}
const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  prefix = "works-4";
const levels: Record<string, number> = { near: 14000, far: 900 },
  budget: Record<string, Record<string, number>> = { [tractor.row.id]: { near: 25000, far: 1500 } };
const BEHIND_CAB = -0.17;
const trucks: Truck[] = JSON.parse(readFileSync(`${from}/index.json`, "utf8")),
  truck = trucks.find((v) => v.id === "truck")!;
const placed = (stretch: number) => {
  const shift = -(truck.front + truck.rear - stretch) / 2;
  return (z: number) => (z < BEHIND_CAB ? z - stretch : z) + shift;
};
const chassis = async ({ stretch, cab }: Pick<Haul, "stretch" | "cab">) => {
  const bare = bareTruck(await shellOf(`${from}/truck-near.glb`)),
    move = placed(stretch),
    paint = new Color(cab).toArray().map((v) => Math.round(v * 255)),
    at = bare.at.map((v, k) => (k % 3 === 2 ? move(v) : v)),
    tone = bare.tone.map((v) => Math.round(v * 255));
  for (let k = 0; k < tone.length; k += 4) if (tone[k + 3] === KIND.paint) tone.splice(k, 4, ...paint, KIND.plain);
  return { ...bare, at, tone };
};
const save = async (file: string, level: string, shell: Shell) => {
  const count = shell.index.length / 3,
    most = (budget[file.slice(prefix.length + 1)] ?? levels)[level];
  if (count > most) throw new Error(`${file} ${level}: ${count} > ${most}`);
  const used = [...new Set(shell.index)],
    seat = new Map<number, number>(used.map((k, n) => [k, n])),
    pick = (list: number[], size: number) => used.flatMap((k) => list.slice(k * size, k * size + size));
  await write(
    `${to}/${file}-${level}.glb`,
    new Float32Array(pick(shell.at, 3)),
    new Float32Array(pick(shell.up, 3)),
    {
      COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(pick(shell.tone, 4)), true],
      _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(pick(shell.part, 1)), false],
    },
    new Uint32Array(shell.index.map((k) => seat.get(k)!)),
  );
  console.log(file, level, count);
};
const rowOf = (make: Haul) => {
  const move = placed(make.stretch),
    front = move(truck.front),
    rear = move(truck.rear),
    wheels = truck.wheels.map(([x, y, z, r]): [number, number, number, number] => [x, y, move(z), r]),
    axles = [wheels[2][2], wheels[4][2]],
    place: Place = { front, rear, axles, cab: move(2.2) },
    moves = make.moves?.(place);
  const row = {
    id: make.id,
    file: `${prefix}-${make.id}`,
    front,
    rear,
    tall: make.tall,
    wide: truck.wide,
    long: front - rear,
    base: wheels[0][2] - wheels[wheels.length - 1][2],
    paints: false,
    wheels,
    ...(moves && {
      parts: Array.from({ length: Math.max(...Object.keys(moves).map(Number)) }, (_, k) =>
        wheels[k] ? [wheels[k][2] > 0 ? 2 : 1, ...wheels[k].slice(0, 3)] : (moves[k + 1] ?? null),
      ),
    }),
  };
  return { row, place };
};
const rows: Haul[] = hauls;
const files = [...rows, tractor.row].flatMap(({ id }) =>
  Object.keys(levels).map((level) => `${prefix}-${id}-${level}.glb`),
);
if ([...files, `${prefix}.json`].some((file) => existsSync(`${to}/${file}`)))
  throw new Error("Choose an empty staging folder");
const list: Record<string, unknown>[] = [];
for (const make of rows) {
  const { row, place } = rowOf(make);
  const base = await chassis(make),
    near = builder(true),
    n = base.at.length / 3;
  make.body(near, place);
  await save(row.file, "near", {
    at: [...base.at, ...near.h.at],
    up: [...base.up, ...near.h.up],
    tone: [...base.tone, ...near.h.tone],
    part: [...base.part, ...near.h.part],
    index: [...base.index, ...near.h.index.map((k) => k + n)],
  });
  const far = builder(false);
  farTruck(far, { colour: make.cab, move: placed(make.stretch), wheels: row.wheels });
  make.body(far, place);
  await save(row.file, "far", far.h);
  list.push(row);
}
for (const level of Object.keys(levels)) {
  const b = builder(level === "near");
  tractor.draw(b);
  await save(`${prefix}-${tractor.row.id}`, level, b.h);
}
list.push({ ...tractor.row, file: `${prefix}-${tractor.row.id}` });
writeFileSync(`${to}/${prefix}.json`, JSON.stringify(list), { flag: "wx" });
