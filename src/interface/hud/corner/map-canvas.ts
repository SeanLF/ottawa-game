import { agedLook, type Look } from "../map-style.ts";
import { canvasFor, pixels, squaresIn, stale, THEN, type View } from "./map-coordinates.ts";
import { type Floor, type Mark, paint } from "./map-painter.ts";
import { squares } from "./map-tiles.ts";

const LARGE = 320,
  SIZES = { small: { most: 475_000, density: 3 }, large: { most: 1_340_000, density: 2 } },
  CALM = 300,
  PACE = 1000;
export const picture = () => {
  const canvas = document.createElement("canvas"),
    pen = canvas.getContext("2d", { alpha: false });
  if (!pen) throw new Error("no canvas for the corner map");
  canvas.className =
    "pointer-events-none absolute top-1/2 left-1/2 opacity-0 transition-opacity duration-300 ease-sheet will-change-transform";
  let fresh = true,
    painted: View | null = null,
    worn: Look | null = null,
    before = { zoom: NaN, at: 0 },
    last = 0,
    paints = 0,
    spent = 0;
  const store = squares(() => {
    fresh = true;
  });
  const sized = (view: View): { next: View; ratio: number } => {
    const { most, density } = SIZES[Math.max(view.wide, view.high) > LARGE ? "large" : "small"],
      { wide, high, ratio } = canvasFor(view.wide, view.high, Math.min(devicePixelRatio, density), most),
      across = Math.floor(wide * ratio),
      down = Math.floor(high * ratio);
    if (canvas.width !== across || canvas.height !== down) {
      Object.assign(canvas, { width: across, height: down });
      canvas.style.width = `${wide}px`;
      canvas.style.height = `${high}px`;
    }
    return { next: { ...view, wide, high }, ratio };
  };
  const repaint = (view: View, look: Look, marks: readonly Mark[], floor: Floor | null): boolean => {
    const { next, ratio } = sized(view),
      keys = squaresIn(next),
      { here, settled } = store.want(agedLook(look) ? [...keys, THEN] : keys),
      began = performance.now();
    paint(pen, { view: next, ratio, look, squares: here, marks, floor });
    spent = performance.now() - began;
    paints += 1;
    last = performance.now();
    painted = next;
    worn = look;
    fresh = false;
    return settled;
  };
  return {
    canvas,
    touch: (): void => {
      fresh = true;
    },
    show: (view: View, look: Look, marks: readonly Mark[], floor: Floor | null): boolean => {
      const now = performance.now();
      if (view.zoom !== before.zoom) before = { zoom: view.zoom, at: now };
      let settled = false;
      if (fresh || look !== worn || !painted || stale(painted, view, now - before.at > CALM || now - last > PACE))
        settled = repaint(view, look, marks, floor);
      const from = painted ?? view,
        k = pixels(view.zoom);
      canvas.style.transform = `translate(-50%, -50%) translate(${(from.x - view.x) * k}px, ${(from.y - view.y) * k}px) scale(${2 ** (view.zoom - from.zoom)})`;
      return settled;
    },
    clear: (): void => {
      painted = null;
      canvas.width = canvas.height = 0;
    },
    told: () => ({ paints, spent, bytes: store.bytes(), pixels: canvas.width * canvas.height }),
    end: store.end,
  };
};
