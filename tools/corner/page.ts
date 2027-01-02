import { Map as Chart, type StyleSpecification, setWorkerUrl } from "maplibre-gl";
import { bent } from "../../src/base/core/geo-projection.ts";
import type { Frame } from "../../src/base/core/map-frame.ts";
import { cornerOf, spotOf, squaresIn, THEN, type View } from "../../src/interface/hud/corner/map-coordinates.ts";
import type { Square } from "../../src/interface/hud/corner/map-data-schema.ts";
import { type Mark, paint } from "../../src/interface/hud/corner/map-painter.ts";
import { type Packed, packed } from "../../src/interface/hud/corner/map-tiles.ts";
import { lens } from "../../src/interface/hud/corner/map-view.ts";
import { then } from "../../src/interface/hud/historic-map.ts";
import { markLayer, marksOf } from "../../src/interface/hud/landmark-layer.ts";
import { agedLook, dress, type Look, quiet } from "../../src/interface/hud/map-style.ts";
import { missing } from "../../src/place/buildings/old-town/surviving-buildings.ts";

export interface Shot {
  look: Look;
  zoom: number;
  ratio: number;
  at: [x: number, y: number];
  wide: number;
  high: number;
}
export interface Paced {
  paint: number;
  pack: number;
  bytes: number;
}
interface Given {
  style: StyleSpecification;
  frame: Frame;
  marks: { name: string; r: number; mx: number; my: number; own: number[]; file: string }[];
}
const given = (await (await fetch("/given.json")).json()) as Given,
  { toLngLat } = bent(given.frame),
  marks = given.marks.map((m) => ({ ...m, then: !missing(m) })),
  spots: Mark[] = marks.map(({ name, mx, my, then: old }) => ({ name, then: old, ...spotOf(...toLngLat(mx, my)) })),
  kept = new Map<string, Packed>();
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
const sent = (canvas: HTMLCanvasElement): string => canvas.toDataURL().split(",")[1];
const viewOf = ({ at, zoom, wide, high }: Shot): View => ({ ...spotOf(...toLngLat(...at)), zoom, wide, high });
const engine = async (shot: Shot): Promise<{ picture: string; off: number }> => {
  const box = document.querySelector<HTMLElement>("#map");
  if (!box) throw new Error("no box");
  box.style.width = `${shot.wide}px`;
  box.style.height = `${shot.high}px`;
  const map = new Chart({
    container: box,
    style: quiet(given.style),
    center: toLngLat(...shot.at),
    zoom: shot.zoom,
    pixelRatio: shot.ratio,
    fadeDuration: 0,
    attributionControl: false,
    canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
  });
  map.on("error", (e) => console.error(String(e.error)));
  await map.once("load");
  map.addSource("landmarks", marksOf(marks, toLngLat));
  map.addLayer(markLayer);
  if (agedLook(shot.look)) {
    await then(map);
    map.setFilter("landmarks", ["==", ["get", "then"], true]);
  }
  dress(map, shot.look);
  map.triggerRepaint();
  await map.once("idle");
  const ours = lens(viewOf(shot)),
    off = Math.max(
      ...[-40, 0, 55].flatMap((dx) =>
        [-45, 0, 30].map((dy) => {
          const spot = toLngLat(shot.at[0] + dx, shot.at[1] + dy),
            a = map.project(spot),
            b = ours.project(spot);
          return Math.hypot(a.x - b.x, a.y - b.y);
        }),
      ),
    ),
    picture = sent(map.getCanvas());
  map.remove();
  return { picture, off };
};
const squaresFor = async (shot: Shot): Promise<{ all: Packed[]; pack: number }> => {
  let pack = 0;
  const keys = [...squaresIn(viewOf(shot)), ...(agedLook(shot.look) ? [THEN] : [])];
  for (const key of keys)
    if (!kept.has(key)) {
      const r = await fetch(`/lines/${key}`),
        text = await new Response((r.body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).text(),
        began = performance.now();
      kept.set(key, packed(JSON.parse(text) as Square, cornerOf(key)));
      pack += performance.now() - began;
    }
  return { all: keys.flatMap((key) => kept.get(key) ?? []), pack };
};
const ours = async (shot: Shot, times = 1): Promise<{ picture: string; paced: Paced }> => {
  const canvas = Object.assign(document.createElement("canvas"), {
      width: shot.wide * shot.ratio,
      height: shot.high * shot.ratio,
    }),
    pen = canvas.getContext("2d", { alpha: false });
  if (!pen) throw new Error("no canvas");
  const { all, pack } = await squaresFor(shot),
    scene = { view: viewOf(shot), ratio: shot.ratio, look: shot.look, squares: all, marks: spots, floor: null },
    spent: number[] = [];
  for (let k = 0; k < times; k += 1) {
    const began = performance.now();
    paint(pen, scene);
    if (times > 1) pen.getImageData(0, 0, 1, 1);
    spent.push(performance.now() - began);
  }
  return {
    picture: sent(canvas),
    paced: {
      paint: spent.sort((a, b) => a - b)[times >> 1],
      pack,
      bytes: all.reduce((n, { bytes }) => n + bytes, 0),
    },
  };
};
const drawing = { engine, ours };
declare global {
  interface Window extends Readonly<typeof drawing> {}
}
Object.assign(window, drawing);
