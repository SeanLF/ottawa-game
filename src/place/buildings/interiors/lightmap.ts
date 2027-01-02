import { blocks } from "./department.ts";
import type { Ceiling } from "./lamps.ts";
import { on, type Plan, type Plate, type Point, type Segment } from "./plan.ts";
import { lookOf, type Style } from "./style.ts";
import type { Tint } from "./triangle-buffer.ts";

export interface Lit {
  outline: Plan["outline"];
  stories: readonly Pick<Plan["stories"][number], "floor" | "level">[];
}
type Pen = OffscreenCanvasRenderingContext2D;
type Frame = ReturnType<typeof frameOf>;
type Story = Plan["stories"][number];

export const SIDE = 768;
const GRID = 3,
  SHOP = 0.46,
  UNDER = 0.24;
const css = (t: Tint, a: number) => `rgba(${t.map((v) => Math.round(v * 255)).join(",")},${a})`;
export const frameOf = (plan: Lit) => {
  const xs = plan.outline.flat().map((p) => p[0]),
    ys = plan.outline.flat().map((p) => p[1]),
    x0 = Math.min(...xs) - 6,
    y0 = Math.min(...ys) - 6,
    wide = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) + 6;
  return { x0, y0, wide };
};
const penOf = ({ x0, y0, wide }: Frame): Pen => {
  const g = new OffscreenCanvas(SIDE, SIDE).getContext("2d", { willReadFrequently: true }) as Pen,
    px = SIDE / wide;
  g.setTransform(px, 0, 0, px, -x0 * px, -y0 * px);
  g.lineCap = "round";
  g.lineJoin = "round";
  return g;
};
const washed = (g: Pen, { x0, y0, wide }: Frame, t: Tint) => {
  g.globalCompositeOperation = "source-over";
  g.fillStyle = css(t, 1);
  g.fillRect(x0, y0, wide, wide);
  g.globalCompositeOperation = "lighter";
};
const shape = (g: Pen, plates: Plate[]) => {
  g.beginPath();
  for (const p of plates)
    for (const r of [p.outer, ...p.holes]) {
      r.forEach(([x, y], k) => {
        if (k) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.closePath();
    }
};
const lines = (g: Pen, all: Segment[]) => {
  g.beginPath();
  for (const [ax, ay, bx, by] of all) {
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
  }
};
const pool = (g: Pen, [x, y]: Point, r: number, t: Tint, a: number) => {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, css(t, a));
  s.addColorStop(0.45, css(t, a * 0.55));
  s.addColorStop(1, css(t, 0));
  g.fillStyle = s;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
const soft = (g: Pen, widths: number[], t: Tint, a: number) => {
  g.strokeStyle = css(t, a);
  for (const w of widths) {
    g.lineWidth = w;
    g.stroke();
  }
};
const shop = (lit: Pen, frame: Frame, style: Style, r: Story["rooms"][number]) => {
  const { light } = lookOf(style, r);
  lines(lit, r.front);
  soft(lit, [9, 6, 3.5, 1.8], light, 0.05);
  lit.save();
  shape(lit, r.floor);
  lit.clip("evenodd");
  washed(lit, frame, light.map((c) => c * SHOP) as Tint);
  const at = r.floor.flatMap((p) => p.outer),
    lo = [0, 1].map((k) => Math.floor(Math.min(...at.map((p) => p[k])) / GRID)),
    hi = [0, 1].map((k) => Math.ceil(Math.max(...at.map((p) => p[k])) / GRID));
  for (let i = lo[0]; i < hi[0]; i += 1)
    for (let j = lo[1]; j < hi[1]; j += 1) {
      const p: Point = [(i + 0.5) * GRID, (j + 0.5) * GRID];
      if (on(r.floor, ...p)) pool(lit, p, 2.4, light, 0.34);
    }
  for (const b of blocks(r)) pool(lit, b.at, 7, light, 0.22);
  lit.restore();
};
const shade = (g: Pen, s: Story) => {
  g.globalCompositeOperation = "source-over";
  lines(g, [...s.walls, ...s.rooms.flatMap((r) => [...r.solid, ...(r.shut ? r.front : [])])]);
  for (const w of [2.2, 1.3, 0.6]) soft(g, [w], [0, 0, 0], 0.17);
};
const storey = ([lit, sun]: readonly [Pen, Pen], plan: Plan, style: Style, s: Story, ceiling?: Ceiling) => {
  const frame = frameOf(plan),
    top = Math.max(...plan.stories.map((o) => o.level)),
    white: Tint = [1, 1, 1];
  washed(lit, frame, style.hall.lamp.map((c) => c * style.hall.base) as Tint);
  washed(sun, frame, [0, 0, 0]);
  for (const lamp of ceiling?.lamps ?? []) pool(lit, lamp, 5.4, style.hall.lamp, 0.26);
  for (const o of ceiling?.slats ?? []) if (o.open) pool(lit, [o.x, o.y], 3.2, style.hall.lamp, 0.035);
  for (const r of s.rooms) if (!r.shut) shop(lit, frame, style, r);
  for (const d of plan.doors) if (d.level === s.level) pool(sun, d.at, 13, white, 0.55);
  const above = plan.stories.find((o) => o.level === Math.min(top, s.level + 1));
  shape(lit, above?.holes ?? []);
  lit.fillStyle = css(style.hall.lamp, UNDER);
  lit.fill("evenodd");
  shape(sun, above?.holes ?? []);
  sun.fillStyle = css(white, style.hall.sun - 0.05 * (top - s.level));
  sun.fill("evenodd");
  soft(sun, [9, 6, 3.5, 1.5], white, 0.05);
  shade(lit, s);
  shade(sun, s);
};
export const painted = (plan: Plan, style: Style, ceilings: Map<number, Ceiling>): Uint8Array<ArrayBuffer> => {
  const frame = frameOf(plan),
    pens = [penOf(frame), penOf(frame)] as const,
    [lit, sun] = pens,
    data = new Uint8Array(SIDE * SIDE * 4 * plan.stories.length);
  for (const [layer, s] of plan.stories.entries()) {
    storey(pens, plan, style, s, ceilings.get(s.level));
    const a = lit.getImageData(0, 0, SIDE, SIDE).data,
      b = sun.getImageData(0, 0, SIDE, SIDE).data;
    for (let k = 0; k < a.length; k += 4) a[k + 3] = b[k];
    data.set(a, layer * SIDE * SIDE * 4);
  }
  return data;
};
