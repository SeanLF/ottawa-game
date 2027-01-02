import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import type { BufferAttribute, InterleavedBufferAttribute, Mesh } from "three";
import { createServer } from "vite";
import { STYLES } from "../base/contracts/city.ts";
import type { Block } from "../place/ground/city-blocks/block.ts";
import locked from "./blocks.json" with { type: "json" };

type Parts = Record<string, string>;
type Job = (asked: never) => Promise<unknown>;
type Attribute = BufferAttribute | InterleavedBufferAttribute;
const root = join(import.meta.dirname, "..", ".."),
  cache = join(root, "builder/cache"),
  page = join(root, "builder/page"),
  tileFile = (i: string, j: string) => join(cache, `${locked.tiles}_${i}_${j}.json`),
  away = Object.values(locked.blocks).every((at) => existsSync(tileFile(...(at.split(",") as [string, string]))))
    ? false
    : "needs the city data";

const mixed = (seed: number, value: number): number => Math.imul(seed ^ value, 0x01000193) >>> 0;
const row = (points: readonly (readonly number[])[], unit: string, triangles?: number): string => {
  const axes = Math.min(3, points[0]?.length ?? 0),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  let sum = 0;
  for (const point of points) {
    let one = 0x811c9dc5;
    for (let k = 0; k < point.length; k += 1) {
      const v = Math.round(point[k] * 100);
      one = mixed(one, v);
      if (k < axes) {
        low[k] = Math.min(low[k], v);
        high[k] = Math.max(high[k], v);
      }
    }
    sum = (sum + mixed(one, one >>> 15)) >>> 0;
  }
  const corner = (end: number[]) =>
    end
      .slice(0, axes)
      .map((v) => v / 100)
      .join(" ");
  return [
    `${points.length} ${unit}`,
    ...(triangles === undefined ? [] : [`${triangles} triangles`]),
    ...(points.length ? [`from ${corner(low)} to ${corner(high)}`] : []),
    `sum ${sum.toString(16)}`,
  ].join(", ");
};
const rows = (all: ArrayLike<number>, stride: number, columns = stride): number[][] =>
  Array.from({ length: all.length / stride }, (_, k) => Array.from({ length: columns }, (_, c) => all[k * stride + c]));
const differences = (city: string, block: string, was: Record<string, string | null>, now: Parts): string[] =>
  [...new Set([...Object.keys(was), ...Object.keys(now)])]
    .filter((part) => (was[part] ?? undefined) !== now[part])
    .map(
      (part) =>
        `${city} city, block ${block}, ${part}: was "${was[part] ?? "nothing"}", now "${now[part] ?? "nothing"}"`,
    );

const served = (url: string): string | null => {
  const tile = url.match(/^\/tile\/(-?\d+)\/(-?\d+)$/);
  if (tile) return tileFile(tile[1], tile[2]);
  if (url.startsWith("/models/")) return join(page, url);
  return /^\/[a-z]+$/.test(url) ? join(cache, "city", `${url}.json`) : null;
};
const blank = (): unknown =>
  new Proxy(() => {}, {
    get: (_, key) => (key === Symbol.toPrimitive || key === "width" ? (key === "width" ? 0 : () => 0) : blank()),
    apply: blank,
    set: () => true,
  });
const decoded = async ({ blob, red }: { blob: Blob; red: boolean }) => {
  const { data, info } = await sharp(await blob.arrayBuffer())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
    all = red ? Uint8Array.from({ length: info.width * info.height }, (_, k) => data[k * 4]) : new Uint8Array(data);
  return { data: all, width: info.width, height: info.height };
};
const element = () => ({ width: 1, height: 1, style: {}, getContext: blank, addEventListener: () => {} });
const pretend = (jobs: Record<string, Job>, asked: Promise<unknown>[]): void => {
  const real = fetch,
    later = setTimeout,
    store = { getItem: () => null, setItem: () => {} };
  class Thread {
    job: Job | undefined;
    heard: ((said: { data: unknown }) => void) | undefined;
    constructor(url: URL) {
      this.job = jobs[url.pathname.split("/").at(-1) ?? ""];
    }
    addEventListener(kind: string, hear: (said: { data: unknown }) => void): void {
      if (kind === "message") this.heard = hear;
    }
    postMessage(what: never): void {
      if (this.job) asked.push(this.job(what).then((data) => this.heard?.({ data })));
    }
    terminate(): void {}
  }
  console.info = () => {};
  Object.assign(globalThis, {
    Worker: Thread,
    window: globalThis,
    self: globalThis,
    location: { search: "?still", hostname: "", href: "http://city/" },
    localStorage: store,
    sessionStorage: store,
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: (run: () => void, ms: number) => later(run, ms).unref(),
    document: { body: { dataset: {} }, createElement: element, createElementNS: element },
    fetch: async (url: string | URL, how?: RequestInit): Promise<Response> => {
      if (String(url).startsWith("data:")) return real(url, how);
      const file = served(String(url));
      return file && existsSync(file) ? new Response(readFileSync(file)) : new Response(null, { status: 404 });
    },
  });
};

const built = async (): Promise<Record<string, Record<string, Parts>>> => {
  const server = await createServer({
      root,
      configFile: false,
      appType: "custom",
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false, watch: null, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
      resolve: { tsconfigPaths: true, alias: [{ find: /^three$/, replacement: "three/webgpu" }] },
      ssr: { noExternal: ["three", "@matthewjacobson/str8"] },
    }),
    load = <T>(path: string) => server.ssrLoadModule(path) as Promise<T>,
    asked: Promise<unknown>[] = [];
  pretend(
    {
      "pixels.worker.ts": decoded,
      "roof.worker.ts": async (what: never) => {
        const str8 = await load<{ init: () => Promise<void> }>("@matthewjacobson/str8"),
          { lid, PLANNER } = await load<typeof import("../base/design/wasm-memory-cap.ts")>(
            "/src/base/design/wasm-memory-cap.ts",
          );
        await str8.init();
        lid(PLANNER);
        return (await load<typeof import("../base/design/roof-planner.ts")>("/src/base/design/roof-planner.ts")).plan(
          what,
        );
      },
      "nordic.worker.ts": async (what: never) =>
        (
          await load<typeof import("../place/buildings/nordic/nordic.worker.ts")>(
            "/src/place/buildings/nordic/nordic.worker.ts",
          )
        ).generate(what),
    },
    asked,
  );
  const THREE = await load<typeof import("three/webgpu")>("three/webgpu"),
    { raise } = await load<typeof import("../place/ground/city-blocks/block.ts")>(
      "/src/place/ground/city-blocks/block.ts",
    ),
    { buildings } = await load<typeof import("../interface/app/building-lookup.ts")>(
      "/src/interface/app/building-lookup.ts",
    ),
    { landmarks } = await load<typeof import("../place/buildings/building-models/landmarks.ts")>(
      "/src/place/buildings/building-models/landmarks.ts",
    ),
    { world } = await load<typeof import("../base/core/world-settings.ts")>("/src/base/core/world-settings.ts"),
    { me } = await load<typeof import("../base/core/runtime-globals.ts")>("/src/base/core/runtime-globals.ts"),
    { cityOf } = await load<typeof import("../base/city-styles/city.ts")>("/src/base/city-styles/city.ts"),
    { nordic } = await load<typeof import("../place/buildings/nordic/index.ts")>(
      "/src/place/buildings/nordic/index.ts",
    ),
    { drives } = await load<typeof import("../place/ground/roads/road-network.ts")>(
      "/src/place/ground/roads/road-network.ts",
    ),
    { aged } = await load<typeof import("../place/buildings/old-town/old-houses.ts")>(
      "/src/place/buildings/old-town/old-houses.ts",
    ),
    { netOf } = await load<typeof import("../place/buildings/old-town/street-net.ts")>(
      "/src/place/buildings/old-town/street-net.ts",
    ),
    { laidOut } = await load<typeof import("../place/buildings/old-town/old-lots.ts")>(
      "/src/place/buildings/old-town/old-lots.ts",
    ),
    { groundOf } = await load<typeof import("../place/buildings/old-town/old-terrain.ts")>(
      "/src/place/buildings/old-town/old-terrain.ts",
    );
  const scene = new THREE.Scene(),
    marks = await landmarks(scene),
    kinds = (await (await fetch("/kinds")).json()) as Record<string, number>,
    { ways } = await drives(),
    lots = laidOut(netOf(ways));

  const shape = (all: Map<string, [number[][], number]>, part: string, at: Attribute, order: ArrayLike<number>) => {
    const [points, triangles] = all.get(part) ?? [[], 0];
    for (let k = 0; k < at.count; k += 1) points.push([at.getX(k), at.getY(k), at.getZ(k)]);
    all.set(part, [points, triangles + (order.length || at.count) / 3]);
  };
  const meshed = (all: Map<string, [number[][], number]>): Parts =>
    Object.fromEntries([...all].map(([part, [points, triangles]]) => [part, row(points, "points", triangles)]));
  const drawn = (tile: Block): Parts => {
    const all = new Map<string, [number[][], number]>();
    tile.group.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const { index, attributes } = mesh.geometry,
        named = [mesh.material].flat()[0].name || "other",
        part = mesh === tile.land ? "ground" : mesh === tile.cap ? "roof caps" : named;
      shape(all, part, attributes.position, index?.array ?? []);
    });
    for (const { bed, geometry } of tile.held) {
      const range = bed.getGeometryRangeAt(geometry);
      assert.ok(range);
      const { vertexStart, vertexCount, indexCount } = range,
        from = bed.geometry.getAttribute("position"),
        at = new THREE.Float32BufferAttribute(
          Array.from({ length: vertexCount }, (_, k) => [
            from.getX(vertexStart + k),
            from.getY(vertexStart + k),
            from.getZ(vertexStart + k),
          ]).flat(),
          3,
        );
      shape(all, [bed.material].flat()[0].name || "other", at, { length: indexCount });
    }
    return meshed(all);
  };
  const listed = (tile: Block): Parts => {
    const { grove } = tile,
      signs = [...tile.signs, ...tile.titles, ...tile.silent].map((s) => s.slice(0, 6) as number[]);
    return {
      trees: row(rows(grove.rows.subarray(0, grove.count * 8), 8, 7), "trees"),
      shrubs: row(rows(grove.plot?.rows ?? [], 8), "shrubs"),
      "bank plants": row(rows(grove.bank?.rows ?? [], 8), "plants"),
      "low plants": row(rows(grove.low?.rows ?? [], 8), "plants"),
      signs: row(signs, "signs"),
      posts: row(
        tile.posts.map((p) => [p.x, p.y, p.z ?? 0, p.r]),
        "posts",
      ),
      "shop fronts": row(
        tile.fronts.walls().map((w) => [w.ax, w.ay, w.base, w.bx, w.by, w.from, w.to]),
        "walls",
      ),
      lots: row(
        tile.lots.map((l) => [...l.at, l.top, l.own]),
        "lots",
      ),
    };
  };
  const older = (tile: Block): Parts => {
    const old = aged(tile, groundOf([tile]), lots(tile.i, tile.j), [tile]);
    return {
      "old walls": row(rows(old.whole, 8, 7), "walls"),
      "old trees": row(rows(old.grove.rows.subarray(0, old.grove.count * 8), 8, 7), "trees"),
      "old signs": row(
        old.signs.map((s) => s.slice(0, 6) as number[]),
        "signs",
      ),
      "old homes": row(
        old.homes.map((h) => [...h.a, h.base, ...h.b, h.top]),
        "homes",
      ),
      "old ground tops": row(
        Array.from(old.tops, (high, k) => [k % 128, Math.floor(k / 128), high]).filter(([, , high]) => high),
        "cells",
      ),
    };
  };
  const grown = new THREE.Scene();
  let wanted: Block | undefined;
  const houses = nordic(grown, (a, b) => {
    if (!wanted || Math.abs(a - wanted.i) > 1 || Math.abs(b - wanted.j) > 1) return undefined;
    return a === wanted.i && b === wanted.j ? wanted : { ...wanted, whole: new Float32Array() };
  });
  const generated = async (tile: Block): Promise<Parts> => {
    wanted = tile;
    houses.show(0, 0, 0);
    await Promise.all(asked);
    await new Promise((done) => setImmediate(done));
    const all = new Map<string, [number[][], number]>();
    grown.getObjectByName("nordic")?.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) shape(all, "nordic houses", mesh.geometry.attributes.position, mesh.geometry.index?.array ?? []);
    });
    return meshed(all);
  };

  const out: Record<string, Record<string, Parts>> = {};
  for (const style of STYLES) {
    world.set({ style, month: 7, hour: 12 });
    me.dream = cityOf(style).streets === "solarpunk" ? 1 : 0;
    out[style] = {};
    for (const [block, at] of Object.entries(locked.blocks)) {
      const [i, j] = at.split(",").map(Number),
        tile = await raise(i, j, {
          scene,
          marks: await houses.marksFor(i, j, marks),
          kinds,
          books: buildings(new Map()),
          read: () => true,
          turn: async () => {},
        });
      while (tile.roof === undefined) await new Promise((done) => setImmediate(done));
      out[style][block] = {
        ...drawn(tile),
        ...listed(tile),
        ...(cityOf(style).year !== null && older(tile)),
        ...(cityOf(style).houses &&
          at === locked.blocks[locked.grown as keyof typeof locked.blocks] &&
          (await generated(tile))),
      };
    }
  }
  await server.close();
  return out;
};

test("a city block is made of the same walls, ground, trees and signs as before", { skip: away }, async () => {
  const now = await built(),
    today: Record<string, Parts> = locked.cities.today,
    cities: Record<string, Record<string, Record<string, string | null>>> = locked.cities;
  const changed = STYLES.flatMap((city) =>
    Object.keys(locked.blocks).flatMap((block) =>
      differences(
        city,
        `${block} (${locked.blocks[block as keyof typeof locked.blocks]})`,
        { ...today[block], ...cities[city]?.[block] },
        now[city][block],
      ),
    ),
  );
  assert.equal(
    changed.length,
    0,
    `${changed.join("\n")}\nif this change is meant, write each new value over the old one in src/checks/blocks.json`,
  );
});
