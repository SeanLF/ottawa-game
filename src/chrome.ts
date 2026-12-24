import { Map as Chart, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./chrome.css";
import { northOffset, toLngLat, toLocal } from "./frame";

export interface Me { x: number; y: number; look: number; tilt: number; lift: number; dream: number }
export interface World {
  me: Me; still: boolean;
  tiles: Map<string, { i: number; j: number }>; busy: Map<string, unknown>; paints: Map<string, unknown>;
  go(x: number, y: number, land?: boolean): void; clearSpot(x: number, y: number): [number, number]; turn(): void;
  tour(): { x: number; y: number } | null; speed(): number; street(): string;
}
const need = <T extends Element>(q: string) => { const e = document.querySelector<T>(q); if (!e) throw new Error(`no ${q}`); return e; };
export const chrome = (world: World) => {
  const { me } = world, frame = need<HTMLElement>("#map"), swap = need<HTMLButtonElement>("#swap"), where = need<HTMLElement>("#where"), pin = document.createElement("div");
  pin.className = "pin";
  pin.innerHTML = '<svg viewBox="-60 -60 120 120" aria-hidden="true"><path class="cone" d="M0 0 L-26 -52 A58 58 0 0 1 26 -52 Z"/><circle r="9"/></svg>';
  const map = new Chart({ container: "chart", style: "https://tiles.openfreemap.org/styles/liberty", center: toLngLat(me.x, me.y), zoom: 15, attributionControl: false, dragRotate: false, pitchWithRotate: false });
  const mark = new Marker({ element: pin, rotationAlignment: "map" }).setLngLat(toLngLat(me.x, me.y)).addTo(map);
  let large = false, held = 0;
  const size = (big: boolean) => { large = big; frame.classList.toggle("large", big); if (!big) held = 0; };
  new ResizeObserver(() => map.resize()).observe(frame);
  map.on("dragstart", () => { held = performance.now() + 8000; });
  map.on("wheel", () => { held = Math.max(held, performance.now() + 1500); });
  map.on("click", (e) => { const [x, y] = toLocal(e.lngLat.lng, e.lngLat.lat); world.go(...world.clearSpot(x, y), me.lift < 14); size(false); });
  need<HTMLButtonElement>("#size").onclick = () => size(!large);
  addEventListener("keydown", (e) => { if (!e.repeat && e.code === "KeyM") size(!large); if (e.code === "Escape") size(false); });
  swap.onclick = () => { world.turn(); swap.blur(); };
  const tick = () => {
    const at = toLngLat(me.x, me.y);
    mark.setLngLat(at).setRotation(90 - (me.look + northOffset) * 180 / Math.PI);
    if (performance.now() > held && !map.isZooming()) map.jumpTo({ center: at });
    const text = me.dream ? "Show Ottawa today" : "Grow it solarpunk", fast = world.speed();
    if (swap.textContent !== text) swap.textContent = text;
    where.textContent = [world.street(), fast > 8 ? `${Math.round(fast * 3.6)} km/h` : ""].filter(Boolean).join(", ");
  };
  return { tick, map };
};
