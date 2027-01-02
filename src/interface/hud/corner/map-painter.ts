import { FLOOR, type FloorRow, floorLooks, NAME, toneOf, widthAt } from "../floorlook.ts";
import { agedLook, colours, facesOf, hatched, type Look, looks, seenIn, shouted } from "../map-style.ts";
import { onView, pixels, place, SIDE, type Spot, type View } from "./map-coordinates.ts";
import { groups, type Line, type Name, type Row, rows } from "./map-data-schema.ts";
import type { Packed } from "./map-tiles.ts";
import { along, anchorsOn, around, type Letter, lettersOf, type Measure, room, type Shaped } from "./street-labels.ts";

type Pen = CanvasRenderingContext2D;
export interface Mark extends Spot {
  name: string;
  then: boolean;
}
export interface FloorShape {
  part: string;
  group: string;
  name: string;
  size: number;
  closed: boolean;
  rings: Spot[][];
}
export interface Floor {
  outline: Spot[][];
  shapes: FloorShape[];
}
export interface Scene {
  view: View;
  ratio: number;
  look: Look;
  squares: readonly Packed[];
  marks: readonly Mark[];
  floor: Floor | null;
}
const PATCH = 12,
  FINE = 0.6,
  FIRST = place.steps[0],
  EVERY = place.steps[1] - FIRST,
  MARKS = rows.findIndex(({ id }) => id === "landmarks");
const wideAt = (wide: readonly number[], zoom: number): number => {
  const at = Math.max(0, Math.min(wide.length - 1, (zoom - FIRST) / EVERY)),
    k = Math.min(wide.length - 2, Math.floor(at));
  return wide[k] + (wide[k + 1] - wide[k]) * (at - k);
};
const shown = ({ from, to, id }: { from: number; to: number; id: string }, zoom: number, then: boolean): boolean =>
  zoom >= from && zoom < to && seenIn(id, then);
const fontOf = ({ id, font }: Name, size: number, then: boolean): string => {
  const [face, ...others] = facesOf(id, then) ?? font,
    [, family, kind] = /^(Noto Sans) (\w+)$/.exec(face) ?? [null, face, "Regular"];
  return `${kind === "Italic" ? "italic " : ""}${kind === "Bold" ? "600 " : ""}${size}px ${[family, ...others, "system-ui"].map((f) => (f.includes(" ") ? `"${f}"` : f)).join(", ")}`;
};
const SHAPES = 400,
  shaped = new Map<string, Shaped>();
const shapeOf = (pen: Pen, text: string, size: number, apart: number): Shaped => {
  const key = `${pen.font} ${text}`,
    had = shaped.get(key);
  if (had) return had;
  if (shaped.size >= SHAPES) shaped.clear();
  const made = lettersOf(text, size, apart, (part) => pen.measureText(part).width);
  shaped.set(key, made);
  return made;
};
const patterns = new WeakMap<Pen, { look: Look; made: CanvasPattern | null }>();
const hatch = (pen: Pen, look: Look): CanvasPattern | string => {
  const had = patterns.get(pen);
  if (had?.look === look && had.made) return had.made;
  const { width, height, data } = hatched(looks[look].building, looks[look].rim),
    small = Object.assign(document.createElement("canvas"), { width, height }),
    to = small.getContext("2d"),
    image = to?.createImageData(width, height);
  if (image) {
    image.data.set(data);
    to?.putImageData(image, 0, 0);
  }
  const made = pen.createPattern(small, "repeat");
  made?.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
  patterns.set(pen, { look, made });
  return made ?? looks[look].building;
};
const gathered = ({ view, squares }: Scene): Map<number, [Packed, number][]> => {
  const k = pixels(view.zoom),
    out = new Map<number, [Packed, number][]>();
  for (const s of squares) {
    const left = (view.x - view.wide / 2 / k - s.x) * SIDE,
      right = (view.x + view.wide / 2 / k - s.x) * SIDE,
      top = (view.y - view.high / 2 / k - s.y) * SIDE,
      foot = (view.y + view.high / 2 / k - s.y) * SIDE,
      pad = (24 / k) * SIDE,
      tiny = view.zoom < place.least ? (PATCH / k) * SIDE : 0,
      { boxes, shapes } = s;
    for (let n = 0; n < shapes.length; n += 4) {
      if (
        boxes[n] > right + pad ||
        boxes[n + 1] > foot + pad ||
        boxes[n + 2] < left - pad ||
        boxes[n + 3] < top - pad ||
        (shapes[n + 1] && Math.max(boxes[n + 2] - boxes[n], boxes[n + 3] - boxes[n + 1]) < tiny)
      )
        continue;
      const had = out.get(shapes[n]);
      if (had) had.push([s, n]);
      else out.set(shapes[n], [[s, n]]);
    }
  }
  return out;
};
const trace = (pen: Pen, view: View, { x, y, points, rings, shapes }: Packed, n: number): void => {
  const k = pixels(view.zoom) / SIDE,
    dx = (x - view.x) * k * SIDE + view.wide / 2,
    dy = (y - view.y) * k * SIDE + view.high / 2,
    fine = FINE / k;
  for (let r = shapes[n + 2]; r < shapes[n + 3]; r += 1) {
    const last = rings[r + 1] - 2;
    let px = points[rings[r]],
      py = points[rings[r] + 1];
    pen.moveTo(px * k + dx, py * k + dy);
    for (let p = rings[r] + 2; p <= last; p += 2) {
      const qx = points[p],
        qy = points[p + 1];
      if (p < last && Math.abs(qx - px) + Math.abs(qy - py) < fine) continue;
      pen.lineTo(qx * k + dx, qy * k + dy);
      px = qx;
      py = qy;
    }
    if (shapes[n + 1]) pen.closePath();
  }
};
const stroke = (pen: Pen, wide: number, colour: string, alpha = 1): void => {
  if (wide <= 0) return;
  pen.lineWidth = wide;
  pen.strokeStyle = colour;
  pen.globalAlpha = alpha;
  pen.stroke();
  pen.globalAlpha = 1;
};
const shores = (pen: Pen, lines: readonly Line[], zoom: number, edge: string, water: string): void => {
  pen.save();
  pen.clip();
  for (const { offset, alpha, wide } of [...lines].reverse()) {
    const half = wideAt(wide, zoom) / 2;
    stroke(pen, (offset + half) * 2, edge, alpha);
    stroke(pen, (offset - half) * 2, water);
  }
  pen.restore();
};
const write = (pen: Pen, ratio: number, { letters, halo, colour, ring, font }: Word): void => {
  pen.font = font;
  pen.lineWidth = halo * 2;
  pen.lineJoin = "round";
  pen.strokeStyle = ring;
  pen.fillStyle = colour;
  for (const draw of ["strokeText", "fillText"] as const)
    for (const { text, x, y, turn } of letters) {
      if (!turn) {
        pen[draw](text, x, y);
        continue;
      }
      const c = Math.cos(turn) * ratio,
        s = Math.sin(turn) * ratio;
      pen.setTransform(c, s, -s, c, x * ratio, y * ratio);
      pen[draw](text, 0, 0);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
};
const filled = (pen: Pen, { look, ratio }: Scene, { id }: Row): void => {
  const worn = colours({ id, type: "fill" }, looks[look]),
    house = id === "then-house",
    rim = worn["fill-outline-color"];
  pen.fillStyle = house ? hatch(pen, look) : worn["fill-color"];
  pen.fill();
  if (!house && rim !== worn["fill-color"]) stroke(pen, 1 / ratio, rim);
};
const lined = (pen: Pen, { view, look }: Scene, row: Line): void => {
  const wide = wideAt(row.wide, view.zoom);
  pen.lineCap = row.cap;
  pen.lineJoin = row.join;
  pen.setLineDash(row.dash.map((d) => d * wide));
  stroke(pen, wide, colours({ id: row.id, type: "line" }, looks[look])["line-color"], row.alpha);
  pen.setLineDash([]);
};
const waved = (pen: Pen, { view, look }: Scene, waves: Line[], at: number): void => {
  const next = rows[at + 1];
  if (next?.type === "line" && next.offset > waves[waves.length - 1].offset) return;
  shores(pen, waves.splice(0), view.zoom, looks[look].wet, looks[look].water);
};
const ground = (pen: Pen, scene: Scene): void => {
  const { view, look } = scene,
    then = agedLook(look),
    found = [...gathered(scene)],
    waves: Line[] = [];
  rows.forEach((row, at) => {
    if (row.type === "name" || !shown(row, view.zoom, then)) return;
    const all = found.flatMap(([group, list]) => (groups[group].includes(at) ? list : []));
    if (!all.length) return;
    pen.beginPath();
    for (const [s, n] of all) trace(pen, view, s, n);
    if (row.type === "fill") filled(pen, scene, row);
    else if (!row.offset) lined(pen, scene, row);
    else {
      waves.push(row);
      waved(pen, scene, waves, at);
    }
  });
};
const ROOM = 60;
interface Word {
  letters: Letter[];
  halo: number;
  colour: string;
  ring: string;
  font: string;
}
interface Desk {
  pen: Pen;
  scene: Scene;
  words: Word[];
  fits: ReturnType<typeof room>;
  measure: Measure;
  near: (x: number, y: number, r?: number) => boolean;
}
const deskOf = (pen: Pen, scene: Scene): Desk => ({
  pen,
  scene,
  words: [],
  fits: room(),
  measure: (text) => pen.measureText(text).width,
  near: (x, y, r = 0) =>
    x > -ROOM - r && y > -ROOM - r && x < scene.view.wide + ROOM + r && y < scene.view.high + ROOM + r,
});
const roomNames = ({ pen, scene: { view, floor, look }, words, fits, measure, near }: Desk): void => {
  if (!floor || view.zoom < NAME.from) return;
  const tones = floorLooks[look],
    size = widthAt(NAME.size, view.zoom),
    ink = { halo: NAME.halo, colour: tones[NAME.tone], ring: tones[NAME.ring] };
  pen.font = `600 ${size}px "Noto Sans", system-ui`;
  for (const { name, rings } of floor.shapes.filter(({ part }) => part === "name").sort((a, b) => b.size - a.size)) {
    const { x, y } = onView(view, rings[0][0]);
    if (!near(x, y)) continue;
    const letters = around(name, x, y, { size, apart: 0, most: NAME.most }, measure);
    if (fits(`${name} ${x} ${y}`, letters, size)) words.push({ letters, font: pen.font, ...ink });
  }
};
const put = ({ pen, scene, words, fits }: Desk, row: Name, text: string, letters: Letter[] | null): void => {
  if (!letters || !fits(text, letters, row.size)) return;
  const worn = colours({ id: row.id, type: "symbol" }, looks[scene.look]);
  words.push({
    letters,
    halo: row.halo,
    colour: worn["text-color"],
    ring: worn["text-halo-color"],
    font: pen.font,
  });
};
const seenLine = (view: View, s: Packed, line: Int32Array): { long: Float64Array; length: number } => {
  const long = new Float64Array(line.length);
  let length = 0;
  for (let i = 0; i < line.length; i += 2) {
    const { x, y } = onView(view, { x: s.x + line[i] / SIDE, y: s.y + line[i + 1] / SIDE });
    long[i] = x;
    long[i + 1] = y;
    if (i) length += Math.hypot(x - long[i - 2], y - long[i - 1]);
  }
  return { long, length };
};
const streetNames = (desk: Desk, row: Name, text: string, s: Packed, line: Int32Array): void => {
  const { pen, scene, near } = desk,
    { view } = scene,
    { long, length } = seenLine(view, s, line);
  const shape = shapeOf(pen, text, row.size, row.apart),
    grown = 2 ** (view.zoom % 1),
    goesOn = [line[0], line[1]].some((v) => v <= 0 || v >= SIDE);
  for (const anchor of anchorsOn(length / grown, shape.wide / grown, row.size, goesOn))
    put(desk, row, text, along(long, anchor * grown, shape, near));
};
const landmarkNames = (desk: Desk, row: Name, say: (name: string) => string): void => {
  const { scene, near, measure } = desk,
    then = agedLook(scene.look);
  for (const mark of scene.marks) {
    const { x, y } = onView(scene.view, mark);
    if ((!then || mark.then) && near(x, y, ROOM))
      put(desk, row, say(mark.name), around(say(mark.name), x, y, row, measure));
  }
};
const inSight = (view: View, s: Packed, box: readonly number[]): boolean => {
  const a = onView(view, { x: s.x + box[0] / SIDE, y: s.y + box[1] / SIDE }),
    b = onView(view, { x: s.x + box[2] / SIDE, y: s.y + box[3] / SIDE });
  return a.x < view.wide + ROOM && a.y < view.high + ROOM && b.x > -ROOM && b.y > -ROOM;
};
const squareNames = (desk: Desk, row: Name, at: number, say: (name: string) => string): void => {
  const {
    scene: { view, squares },
    measure,
  } = desk;
  for (const s of squares)
    for (const { name, line } of s.names.filter((n) => n.row === at && inSight(view, s, n.box))) {
      if (row.along) {
        streetNames(desk, row, say(name), s, line);
        continue;
      }
      const { x, y } = onView(view, { x: s.x + line[0] / SIDE, y: s.y + line[1] / SIDE });
      put(desk, row, say(name), around(say(name), x, y, row, measure));
    }
};
const names = (pen: Pen, scene: Scene): void => {
  const desk = deskOf(pen, scene),
    then = agedLook(scene.look);
  roomNames(desk);
  for (let at = rows.length - 1; at >= 0; at -= 1) {
    const row = rows[at];
    if (row.type !== "name" || !shown(row, scene.view.zoom, then)) continue;
    const loud = row.shout || shouted(row.id, then),
      say = (name: string): string => (loud ? name.toUpperCase() : name);
    pen.font = fontOf(row, row.size, then);
    if (at === MARKS) landmarkNames(desk, row, say);
    else squareNames(desk, row, at, say);
  }
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.beginPath();
  for (const word of desk.words.reverse()) write(pen, scene.ratio, word);
};
const path = (pen: Pen, view: View, rings: readonly Spot[][], closed: boolean): void => {
  for (const ring of rings) {
    ring.forEach((spot, k) => {
      const { x, y } = onView(view, spot);
      if (k) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    });
    if (closed) pen.closePath();
  }
};
const under = (pen: Pen, { view, look }: Scene, { outline }: Floor, { part, tone, alpha = 1 }: FloorRow): void => {
  pen.beginPath();
  if (part === "veil") pen.rect(0, 0, view.wide, view.high);
  path(pen, view, outline, true);
  pen.globalAlpha = alpha;
  pen.fillStyle = floorLooks[look][tone];
  pen.fill(part === "veil" ? "evenodd" : "nonzero");
  pen.globalAlpha = 1;
};
const shape = (pen: Pen, { view, look, ratio }: Scene, one: FloorShape, row: FloorRow): void => {
  const tones = floorLooks[look],
    { part, tone, rim, wide, cap = "butt", dash = [] } = row;
  pen.beginPath();
  path(pen, view, one.rings, one.closed);
  if (wide) {
    const width = widthAt(wide, view.zoom);
    pen.lineCap = cap;
    pen.setLineDash(dash.map((d) => d * width));
    stroke(pen, width, tones[tone]);
    pen.setLineDash([]);
    return;
  }
  pen.fillStyle = tones[part === "room" ? toneOf(one.group) : tone];
  pen.fill("evenodd");
  if (rim) stroke(pen, 1 / ratio, tones[rim]);
};
const storey = (pen: Pen, scene: Scene): void => {
  const { floor } = scene;
  if (!floor) return;
  for (const row of FLOOR.filter(({ part }) => part !== "name"))
    if (row.on === "ground") under(pen, scene, floor, row);
    else for (const one of floor.shapes.filter(({ part }) => part === row.part)) shape(pen, scene, one, row);
};
export const paint = (pen: Pen, scene: Scene): void => {
  const { view, ratio, look } = scene;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.fillStyle = looks[look].land;
  pen.fillRect(0, 0, view.wide, view.high);
  ground(pen, scene);
  storey(pen, scene);
  names(pen, scene);
};
