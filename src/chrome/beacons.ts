import { type Map as Chart, Marker } from "maplibre-gl";
import { northOffset, toLngLat } from "../core/frame";
import { lights } from "./lights";

const LEAST = 22;
/** Draws the lights of a game on the small map. */
export const beacons = (map: Chart) => {
  const all: Marker[] = [];
  const more = (): Marker => {
    const dot = document.createElement("i");
    dot.className =
      "block size-2 rounded-full border border-white bg-[#d52b1e] shadow-[0_1px_2px_#0006] pointer-events-none!";
    dot.setAttribute("aria-hidden", "true");
    const cone = document.createElement("i");
    cone.className =
      "absolute top-1/2 left-1/2 hidden size-9 -translate-1/2 rounded-full bg-[conic-gradient(from_-28deg,currentColor_56deg,transparent_0)] mask-radial-from-20% opacity-60";
    dot.append(cone, "");
    return new Marker({ element: dot, subpixelPositioning: true, rotationAlignment: "map" });
  };
  const circle = document.createElement("i"),
    ring = new Marker({ element: circle, subpixelPositioning: true });
  circle.className = "block rounded-full border-2 border-[#d52b1e] bg-[#d52b1e]/10 pointer-events-none!";
  circle.setAttribute("aria-hidden", "true");
  let shown = 0,
    around = false;
  /** Whoever stands in the street has a face too: only a light with a colour of its own shows which way it looks. */
  return (): void => {
    const { now } = lights;
    for (; all.length < now.length; ) all.push(more());
    now.forEach(({ x, y, tone = "", name = "", face }, k) => {
      const dot = all[k].getElement();
      dot.style.backgroundColor = tone;
      const cone = dot.firstElementChild as HTMLElement,
        words = dot.lastChild as Text;
      const looks = face !== undefined && tone !== "";
      cone.classList.toggle("hidden", !looks);
      if (looks) {
        cone.style.color = tone;
        all[k].setRotation(90 - ((face + northOffset) * 180) / Math.PI);
      } else if (all[k].getRotation()) all[k].setRotation(0);
      if (words.data !== name) {
        words.data = name;
        dot.classList.toggle("size-2", !name);
        dot.classList.toggle("px-1.5", !!name);
        dot.classList.toggle("whitespace-nowrap", !!name);
        dot.classList.toggle("text-xs", !!name);
        dot.classList.toggle("text-white", !!name);
        dot.setAttribute("aria-hidden", String(!name));
      }
      all[k].setLngLat(toLngLat(x, y));
      if (k >= shown) all[k].addTo(map);
    });
    for (let k = now.length; k < shown; k += 1) all[k].remove();
    shown = now.length;
    const found = lights.ring,
      wide = found !== null;
    if (found) {
      const at = toLngLat(found.x, found.y),
        a = map.project(at),
        b = map.project(toLngLat(found.x + found.wide, found.y));
      circle.style.width =
        circle.style.height = `${Math.round(Math.max(LEAST, Math.hypot(a.x - b.x, a.y - b.y) * 2))}px`;
      ring.setOpacity(String(0.3 + 0.7 * found.much));
      ring.setLngLat(at);
      if (!around) ring.addTo(map);
    } else if (around) ring.remove();
    around = wide;
  };
};
