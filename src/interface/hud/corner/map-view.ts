import type { LngLat, Pane } from "../map-interface.ts";
import { inView, lngLatOf, onView, pixels, type Spot, spotOf, type View } from "./map-coordinates.ts";

const LEAST = 11,
  MOST = 20,
  NUDGE = 300,
  within = (zoom: number): number => Math.max(LEAST, Math.min(MOST, zoom)),
  spot = (at: LngLat): Spot => (Array.isArray(at) ? spotOf(...at) : spotOf(at.lng, at.lat));
export const lens = (from: View, clock: () => number = () => performance.now()) => {
  const view = { ...from };
  let ease: { a: View; b: Spot & { zoom: number }; began: number; lasts: number } | null = null;
  const pane: Pane = {
    getZoom: () => view.zoom,
    getCenter: () => {
      const [lng, lat] = lngLatOf(view);
      return { lng, lat };
    },
    project: (at) => onView(view, spot(at)),
    isMoving: () => ease !== null,
    isZooming: () => ease !== null && ease.a.zoom !== ease.b.zoom,
    jumpTo: ({ center, zoom }) => {
      ease = null;
      Object.assign(view, center && spot(center), zoom !== undefined && { zoom: within(zoom) });
    },
    easeTo: ({ center, zoom, duration = NUDGE }) => {
      ease = {
        a: { ...view },
        b: { ...(center ? spot(center) : { x: view.x, y: view.y }), zoom: within(zoom ?? view.zoom) },
        began: clock(),
        lasts: duration,
      };
    },
    panBy: ([x, y]) => {
      ease = null;
      const k = pixels(view.zoom);
      view.x += x / k;
      view.y += y / k;
    },
  };
  return {
    ...pane,
    view: (): View => view,
    size: (wide: number, high: number): void => {
      Object.assign(view, { wide, high });
    },
    tick: (): void => {
      if (!ease) return;
      const { a, b, began, lasts } = ease,
        t = Math.min(1, (clock() - began) / lasts),
        s = t * t * (3 - 2 * t);
      view.x = a.x + (b.x - a.x) * s;
      view.y = a.y + (b.y - a.y) * s;
      view.zoom = a.zoom + (b.zoom - a.zoom) * s;
      if (t === 1) ease = null;
    },
    pinch: (by: number, at: Spot): void => {
      ease = null;
      const held = inView(view, at);
      view.zoom = within(view.zoom + Math.log2(by));
      const now = inView(view, at);
      view.x += held.x - now.x;
      view.y += held.y - now.y;
    },
    zoomBy: (by: number): void => {
      pane.easeTo({ zoom: view.zoom + by });
    },
  };
};
export type Lens = ReturnType<typeof lens>;
