import { Map as Chart, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { World } from "../chrome";
import { northOffset, toLngLat, toLocal } from "../frame";
import { dress, quiet, styleUrl } from "./look";
import { need } from "./need";
import { photoStreets, type Spot } from "./photos";
import type { Travel } from "./travel";

type Size = "small" | "near" | "large";
const rank: Record<Size, number> = { small: 0, near: 1, large: 2 }, SHRINK = 240;
const cone = () => {
  const half = Math.atan(Math.tan(34 * Math.PI / 180) * innerWidth / innerHeight), x = Math.sin(half) * 44, y = -Math.cos(half) * 44;
  return `M0 0L${-x} ${y}A44 44 0 0 1 ${x} ${y}Z`;
};
export const miniMap = (world: World, travel: Travel) => {
  const { me } = world, frame = need<HTMLElement>("#map"), chart = need<HTMLElement>("#chart"), wider = need<HTMLButtonElement>("#size"), back = need<HTMLButtonElement>("#back"), pin = document.createElement("div");
  pin.className = "pin";
  pin.innerHTML = '<svg viewBox="-48 -48 96 96" aria-hidden="true"><defs><radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="44"><stop offset=".15" stop-color="#1a7bf2" stop-opacity=".55"/><stop offset="1" stop-color="#1a7bf2" stop-opacity="0"/></radialGradient></defs><path fill="url(#beam)"/><circle r="7"/></svg>';
  const beam = pin.querySelector("path"), aimBeam = () => beam?.setAttribute("d", cone());
  aimBeam();
  addEventListener("resize", aimBeam);

  const map = new Chart({ container: chart, style: styleUrl, transformStyle: quiet, center: toLngLat(me.x, me.y), zoom: 14.8, minZoom: 11, maxZoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, scrollZoom: { around: "center" } });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  const mark = new Marker({ element: pin, rotationAlignment: "map", subpixelPositioning: true }).setLngLat(toLngLat(me.x, me.y)).addTo(map), photos = photoStreets(map, world.paints);

  let size: Size = "small", inside = false, dragging = false, shrink = 0, hover = 0, mode: "follow" | "hold" | "arrive" = "follow";
  const resize = (next: Size) => {
    const grows = rank[next] > rank[size];
    size = next;
    clearTimeout(shrink);
    frame.dataset.size = next;
    if (grows) chart.dataset.size = next;
    else shrink = window.setTimeout(() => { chart.dataset.size = size; }, SHRINK);
    const large = next === "large", label = large ? "Make the map small" : "Make the map large";
    wider.ariaExpanded = String(large);
    wider.ariaLabel = label;
    wider.title = `${label} (M)`;
  };
  const watch = (next: typeof mode) => {
    mode = next;
    back.hidden = mode !== "hold";
    if (mode === "hold") map.scrollZoom.enable();
    else map.scrollZoom.enable({ around: "center" });
  };
  const home = () => { map.easeTo({ center: toLngLat(me.x, me.y), duration: 350 }); watch("arrive"); };
  const settle = () => { clearTimeout(hover); hover = window.setTimeout(() => { if (!inside && !dragging && size === "near") resize("small"); }, 260); };
  const large = (big: boolean) => { if (big) resize("large"); else { resize(inside ? "near" : "small"); if (mode === "hold") home(); } };

  frame.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; inside = true; clearTimeout(hover); hover = window.setTimeout(() => { if (inside && size === "small") resize("near"); }, 90); });
  frame.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { inside = false; settle(); } });
  map.on("dragstart", () => { dragging = true; watch("hold"); });
  map.on("dragend", () => { dragging = false; settle(); });
  const pick = (p: Spot) => {
    travel.to(p);
    map.easeTo({ center: toLngLat(p.x, p.y), duration: 700 });
    watch("arrive");
    if (size === "large") { inside = false; resize("small"); }
  };
  map.on("click", (e) => {
    if (size === "small" && matchMedia("(hover: none)").matches) { resize("large"); return; }
    const [x, y] = toLocal(e.lngLat.lng, e.lngLat.lat), side = toLocal(...map.unproject([e.point.x + 14, e.point.y]).toArray());
    pick(photos.near(x, y, Math.hypot(side[0] - x, side[1] - y)) ?? { x, y });
  });
  wider.onclick = () => large(size !== "large");
  back.onclick = home;

  let ready = false, worn: boolean | null = null, px = me.x, py = me.y, pl = NaN;
  const colour = () => { if (ready && worn !== !!me.dream) dress(map, worn = !!me.dream); };
  map.on("style.load", () => { ready = true; colour(); });
  const step = () => {
    if (pl !== me.look) { pl = me.look; mark.setRotation(90 - (me.look + northOffset) * 180 / Math.PI); }
    const at = toLngLat(me.x, me.y);
    if (px !== me.x || py !== me.y) { px = me.x; py = me.y; mark.setLngLat(at); }
    if (mode === "arrive" && !map.isMoving() && !world.tour()) watch("follow");
    if (mode !== "follow" || map.isZooming()) return;
    const c = map.getCenter(), p = map.project(at), q = map.project(c);
    if (Math.hypot(p.x - q.x, p.y - q.y) > 0.4) map.jumpTo({ center: at });
  };
  const tick = () => { photos.draw(); colour(); };
  return { map, step, tick, toggle: () => large(size !== "large"), close: () => { if (size !== "large") return false; large(false); return true; }, show: (p: Spot) => { map.easeTo({ center: toLngLat(p.x, p.y), duration: 700 }); watch("arrive"); } };
};
