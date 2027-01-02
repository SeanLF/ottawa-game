import { WebGPURenderer } from "three/webgpu";
import { expect, test } from "vitest";
import { drain, lifts } from "../base/core/runtime-globals.ts";
import type { Exhibit } from "../interface/items-page/layout.ts";
import { type Source, visibleBox } from "../interface/items-page/source.ts";
import { sources } from "../interface/items-page/sources.ts";
import known from "./items-fit.json" with { type: "json" };

const SLACK = 0.5,
  LATE = 12000,
  AT_ONCE = 6;
const up = (v: number): number => Math.ceil(v * 10) / 10;
const fault = async (source: Source, item: Exhibit): Promise<string | null> => {
  const late = new Promise<never>((_, no) => setTimeout(() => no(new Error("late")), LATE)),
    box = visibleBox(await Promise.race([source.make(item.id), late]));
  if (box.isEmpty()) return null;
  const wide = box.max.x - box.min.x,
    deep = box.max.z - box.min.z,
    off = Math.hypot((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2),
    over = Math.max(wide - (item.wide ?? item.radius * 2), deep - (item.deep ?? item.radius * 2));
  if (off <= SLACK && over <= SLACK) return null;
  return `off ${up(off)}, measured [${up(wide)}, ${up(box.max.y - Math.min(0, box.min.y))}, ${up(deep)}]`;
};

test("every exhibit is centred on its slot and fits the space it asks", { timeout: 600000 }, async () => {
  const renderer = new WebGPURenderer();
  await renderer.init();
  lifts(renderer as never);
  const drains = setInterval(() => drain(8, 1e8), 16),
    allowed = new Set<string>(known.ids),
    faults: string[] = [];
  for (const source of sources) {
    const all = await source.list();
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < all.length) {
        const item = all[next++],
          found = await fault(source, item).catch((error: unknown) => `not made: ${String(error)}`);
        if (found && !allowed.has(item.id)) faults.push(`${item.id}: ${found}`);
      }
    };
    await Promise.all(Array.from({ length: source.name === "person" ? 1 : AT_ONCE }, worker));
  }
  clearInterval(drains);
  expect(faults).toEqual([]);
});
