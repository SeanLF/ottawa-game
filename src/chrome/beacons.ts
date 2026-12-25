import { type Map as Chart, Marker } from "maplibre-gl";
import { toLngLat } from "../frame";
import { lights } from "./lights";

/** Draws the lights of a game on the small map. */
export const beacons = (map: Chart) => {
  const all: Marker[] = [];
  const more = (): Marker => { const dot = document.createElement("i"); dot.className = "block size-3 rounded-full border-2 border-white bg-[#d52b1e] shadow-[0_1px_2px_#0006] pointer-events-none!"; dot.setAttribute("aria-hidden", "true"); return new Marker({ element: dot, subpixelPositioning: true }); };
  let shown = 0;
  return (): void => {
    const { now } = lights;
    for (; all.length < now.length; ) all.push(more());
    now.forEach(({ x, y }, k) => { all[k].setLngLat(toLngLat(x, y)); if (k >= shown) all[k].addTo(map); });
    for (let k = now.length; k < shown; k += 1) all[k].remove();
    shown = now.length;
  };
};
