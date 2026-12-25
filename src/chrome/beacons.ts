import { type Map as Chart, Marker } from "maplibre-gl";
import { me } from "../core";
import { toLngLat } from "../frame";
import { lights } from "./lights";

const LEAST = 22, WIDEST = 150;
/** Draws the lights of a game on the small map. */
export const beacons = (map: Chart) => {
  const all: Marker[] = [];
  const more = (): Marker => { const dot = document.createElement("i"); dot.className = "block size-2 rounded-full border border-white bg-[#d52b1e] shadow-[0_1px_2px_#0006] pointer-events-none!"; dot.setAttribute("aria-hidden", "true"); return new Marker({ element: dot, subpixelPositioning: true }); };
  const circle = document.createElement("i"), ring = new Marker({ element: circle, subpixelPositioning: true });
  circle.className = "block rounded-full border-2 border-[#d52b1e] bg-[#d52b1e]/10 pointer-events-none!";
  circle.setAttribute("aria-hidden", "true");
  let shown = 0, around = false;
  return (): void => {
    const { now } = lights;
    for (; all.length < now.length; ) all.push(more());
    now.forEach(({ x, y, tone = "" }, k) => { all[k].getElement().style.backgroundColor = tone; all[k].setLngLat(toLngLat(x, y)); if (k >= shown) all[k].addTo(map); });
    for (let k = now.length; k < shown; k += 1) all[k].remove();
    shown = now.length;
    const wide = lights.ring > 0;
    if (wide) { circle.style.width = circle.style.height = `${Math.round(LEAST + WIDEST * lights.ring)}px`; ring.setLngLat(toLngLat(me.x, me.y)); if (!around) ring.addTo(map); }
    else if (around) ring.remove();
    around = wide;
  };
};
