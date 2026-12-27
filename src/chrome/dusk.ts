import { live } from "./view";

const SMALL = [32, 18] as const,
  SOFT = [256, 144] as const;
let of: Element | null = null,
  tiny: HTMLCanvasElement | null = null;
const size = (c: HTMLCanvasElement, [w, h]: readonly [number, number]): CanvasRenderingContext2D => {
  c.width = w;
  c.height = h;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.imageSmoothingQuality = "high";
  return g;
};
/** Whether the menu stands before the city without a picture of it yet. */
export const wants = (): boolean => {
  const c = live.get("dusk") ?? null;
  if (!c) of = null;
  return c !== null && c !== of;
};
/** Whether the menu has its picture. */
export const pictured = (): boolean => of !== null && live.get("dusk") === of;
/** One soft picture of the city behind the menu, taken right after it was drawn. A live blur of the whole screen would be worked out again with every step in the menu. */
export const takes = (view: HTMLCanvasElement): void => {
  const c = live.get("dusk") as unknown as HTMLCanvasElement | undefined;
  if (!c) return;
  const soft = size(c, SOFT);
  soft.drawImage(view, 0, 0, ...SOFT);
  tiny ??= document.createElement("canvas");
  size(tiny, SMALL).drawImage(c, 0, 0, ...SMALL);
  soft.drawImage(tiny, 0, 0, ...SOFT);
  of = c;
};
