import { toLngLat } from "../../../base/core/map-frame.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { show } from "../../../base/core/ui-store.ts";
import { missing } from "../../../place/buildings/old-town/surviving-buildings.ts";
import type { World } from "../../browser-page/hud-mount.tsx";
import { storeys } from "../floor-viewer.ts";
import { following } from "../map-follow.ts";
import type { LngLat, Seen } from "../map-interface.ts";
import { lookOf } from "../map-style.ts";
import type { Hands } from "../map-view.ts";
import { landmarks } from "../places.ts";
import { plans, spot } from "./floor-plans.ts";
import { picture } from "./map-canvas.ts";
import { fingers } from "./map-gestures.ts";
import type { Mark } from "./map-painter.ts";
import { pins } from "./map-pins.ts";
import { type Lens, lens as lensOf } from "./map-view.ts";

const OPENS = 15.4;
const boxOf = (grow: () => void): HTMLElement => {
  const box = document.createElement("div");
  box.className = "absolute inset-0 touch-none overflow-hidden rounded-[inherit]";
  box.tabIndex = 0;
  box.setAttribute("role", "button");
  box.setAttribute("aria-label", "Make the map large");
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter") grow();
  });
  return box;
};
const marked = async (): Promise<Mark[]> =>
  (await landmarks).map((m) => ({ name: m.name, then: !missing(m), ...spot(m.mx, m.my) }));
const touched = (box: HTMLElement, lens: Lens, hold: () => void, { drag, grow }: Hands): void => {
  const tapped = fingers(box, {
    grab: () => {
      drag(true);
      hold();
    },
    pull: (dx, dy) => lens.panBy([dx, dy], { animate: false }),
    pinch: lens.pinch,
    drop: () => drag(false),
  });
  box.addEventListener("click", () => {
    if (tapped()) grow();
  });
};
const scene = (world: World, element: HTMLElement, lens: Lens) => {
  const { me } = world,
    dark = matchMedia("(prefers-color-scheme: dark)"),
    shown = picture(),
    sheet = plans(shown.touch);
  let marks: Mark[] = [],
    drawn = false;
  void marked().then((found) => {
    marks = found;
    shown.touch();
  });
  return {
    shown,
    sheet,
    draw: (): void => {
      const view = lens.view(),
        look = lookOf(!!me.dream, dark.matches, past());
      if (!view.wide || !view.high) return;
      element.dataset.look = look;
      const settled = shown.show(view, look, marks, sheet.floor());
      if (!settled || drawn) return;
      drawn = true;
      element.dataset.painted = "";
      shown.canvas.classList.remove("opacity-0");
      show("drawn", true);
    },
  };
};
export const corner = (world: World, element: HTMLElement, pin: HTMLElement, hands: Hands) => {
  const { me } = world,
    box = boxOf(hands.grow),
    layer = document.createElement("div"),
    lens = lensOf({ ...spot(me.x, me.y), zoom: OPENS, wide: element.clientWidth, high: element.clientHeight }),
    all = pins(layer),
    { shown, sheet, draw } = scene(world, element, lens),
    size = (): void => lens.size(element.clientWidth, element.clientHeight),
    watches = new ResizeObserver(size);
  let resting = false;
  box.append(shown.canvas, layer);
  element.prepend(box);
  watches.observe(element);
  pin.style.zIndex = "1";
  const mark = all.make({ element: pin });
  mark.setLngLat(toLngLat(me.x, me.y));
  mark.addTo(lens);
  const goes = (x: number, y: number): void => {
      lens.easeTo({ center: toLngLat(x, y), duration: 350 });
      follower.watch("hold");
    },
    rooms = storeys({ map: lens, world, mark, goes, sheet }),
    follower = following({ map: lens, world, pin: all.make, mark, rooms, ready: rooms.step });
  touched(box, lens, () => follower.watch("hold"), hands);
  if (world.still) Object.assign(element, { corner: { lens, told: shown.told } });
  return {
    ...follower,
    closer: () => lens.zoomBy(1),
    wider: () => lens.zoomBy(-1),
    choose: hands.grow,
    step: (dt: number): void => {
      follower.step(dt);
      lens.tick();
      draw();
      all.put();
    },
    mirror: ({ center, zoom }: { center: LngLat; zoom: number }): void => {
      if (resting) return;
      layer.hidden = true;
      lens.jumpTo({ center, zoom });
      draw();
    },
    rest: (): void => {
      resting = box.hidden = true;
      shown.clear();
    },
    wake: (seen: Seen): void => {
      resting = box.hidden = layer.hidden = false;
      size();
      lens.jumpTo(seen);
      follower.resume(seen);
      shown.touch();
      draw();
      all.put();
    },
    end: (): void => {
      watches.disconnect();
      shown.end();
    },
  };
};
