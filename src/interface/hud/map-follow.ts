import { input } from "../../base/core/controls.ts";
import { northOffset, toLngLat } from "../../base/core/map-frame.ts";
import { see, show } from "../../base/core/ui-store.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import { lights } from "./beacon-state.ts";
import { beacons } from "./beacons.ts";
import type { Mode, Pane, Pin, Pins, Seen } from "./map-interface.ts";
import { reach } from "./map-zoom.ts";
import type { Spot } from "./places.ts";

const OPENS = 16,
  BEAT = 0.048;
interface Rooms {
  mine(): void;
  open(): boolean;
  level(): number;
  near(): boolean;
  before(): number;
  resume(seen: Seen): void;
}
export interface Parts<P extends Pane> {
  map: P;
  world: World;
  pin: Pins<P>;
  mark: Pin<P>;
  rooms: Rooms;
  ready: (dt: number, following: boolean) => void;
  free?: (held: boolean) => void;
  from?: Seen;
}
export const following = <P extends Pane>({ map, world, pin, mark, rooms, ready, free, from }: Parts<P>) => {
  const { me } = world,
    shine = beacons(map, pin),
    far = reach(),
    dot = document.createElement("span");
  dot.className = "size-2.5 rounded-full bg-amber-400 ring-2 ring-white pointer-events-none";
  dot.hidden = true;
  const goose = pin({ element: dot });
  goose.setLngLat(toLngLat(me.x, me.y));
  goose.addTo(map);
  let mode: Mode = from?.mode ?? "follow",
    goal: [number, number] | null = null,
    px = me.x,
    py = me.y,
    pl = NaN,
    late = 0;
  const watch = (next: typeof mode) => {
    mode = next;
    show("held", mode === "hold");
    free?.(mode === "hold");
  };
  const home = () => {
    goal = toLngLat(me.x, me.y);
    map.easeTo({ center: goal, duration: 350 });
    rooms.mine();
    watch("arrive");
  };
  const back = () => {
    if (mode === "hold") home();
  };
  const wide = () => {
    if (map.getZoom() > OPENS) map.jumpTo({ zoom: OPENS });
  };
  const follow = (p: Spot) => {
    goal = toLngLat(p.x, p.y);
    map.easeTo({ center: goal, duration: 700 });
    watch("arrive");
  };
  const step = (dt: number) => {
    shine();
    ready(dt, mode === "follow");
    const bird = see("game")?.dot;
    dot.hidden = !bird || (rooms.open() && rooms.level() !== bird.level);
    if (bird && !dot.hidden) goose.setLngLat(toLngLat(bird.x, bird.y));
    const [ax, ay] = input.stick("pan");
    const [, near] = input.stick("zoom");
    if (near) map.jumpTo({ zoom: map.getZoom() + near * 2.4 * dt });
    if (ax || ay) {
      watch("hold");
      map.panBy([ax * 620 * dt, -ay * 620 * dt], { animate: false });
    }
    late += dt;
    if (late < BEAT && mode === "follow" && !map.isMoving() && !rooms.open() && see("map") !== "large") return;
    dt = late;
    late = 0;
    if (pl !== me.look) {
      pl = me.look;
      mark.setRotation(90 - ((me.look + northOffset) * 180) / Math.PI);
    }
    const at = toLngLat(me.x, me.y);
    if (px !== me.x || py !== me.y) {
      px = me.x;
      py = me.y;
      mark.setLngLat(at);
    }
    if (mode === "arrive" && !map.isMoving() && !world.tour()) watch("follow");
    if (mode !== "follow" || map.isZooming()) return;
    if (see("map") === "small" && !rooms.open() && !map.isMoving()) {
      const zoom = far.step(dt, me.x, me.y, map.getZoom(), lights.close);
      if (zoom !== null) {
        map.jumpTo({ center: at, zoom });
        return;
      }
    } else far.rest();
    const c = map.getCenter(),
      p = map.project(at),
      q = map.project(c);
    if (Math.hypot(p.x - q.x, p.y - q.y) > 0.4) map.jumpTo({ center: at });
  };
  if (from) watch(mode);
  const seen = (): Seen => {
    const { lng, lat } = map.getCenter();
    return {
      center: map.isMoving() && goal ? goal : [lng, lat],
      zoom: map.getZoom(),
      mode,
      near: rooms.near(),
      before: rooms.before(),
    };
  };
  const resume = (next: Seen): void => {
    watch(next.mode);
    far.rest();
    rooms.resume(next);
  };
  return { step, home, back, follow, wide, watch, seen, resume };
};
