import type { MapSize } from "../../base/contracts/view.ts";
import { input } from "../../base/core/controls.ts";
import { northOffset } from "../../base/core/map-frame.ts";
import { note, see, show } from "../../base/core/ui-store.ts";
import { world as playing } from "../../base/core/world-settings.ts";
import { phone } from "../../base/quality/settings.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import type { corner } from "./corner/minimap.ts";
import type { chart, Hands } from "./map-view.ts";
import type { Plan } from "./places.ts";
import type { Travel } from "./travel.ts";

export const sized =
  "w-(--w) h-(--h) data-[map=small]:[--w:12.25rem] data-[map=small]:[--h:8.25rem] data-[map=near]:[--w:19.5rem] data-[map=near]:[--h:13.75rem] low:data-[map=small]:[--w:9rem] low:data-[map=small]:[--h:6rem] data-[map=large]:[--w:min(55rem,var(--wide))] data-[map=large]:[--h:min(38.75rem,calc(var(--tall)-3.75rem-var(--foot)-var(--under)))] compact:data-[map=large]:[--w:100vw]! compact:data-[map=large]:[--h:100dvh]! max-sm:data-[map=small]:[--w:7.75rem] max-sm:data-[map=small]:[--h:6.5rem] max-sm:data-[map=near]:[--w:12.5rem] max-sm:data-[map=near]:[--h:10rem]";
const rank: Record<MapSize, number> = { small: 0, near: 1, large: 2 },
  SHRINK = 240,
  WAITING = ["absolute", "top-1/2", "left-1/2", "-translate-1/2"];
const cone = () => {
  const half = Math.atan((Math.tan((34 * Math.PI) / 180) * innerWidth) / innerHeight),
    x = Math.sin(half) * 44,
    y = -Math.cos(half) * 44;
  return `M0 0L${-x} ${y}A44 44 0 0 1 ${x} ${y}Z`;
};
export const miniMap = (world: World, travel: Travel) => {
  const { me } = world,
    element = document.createElement("div");
  element.className = `${sized} chart absolute! top-1/2 left-1/2 -translate-1/2`;
  element.dataset.map = "small";
  const pinned = (beam: string): HTMLElement => {
    const pin = document.createElement("div");
    pin.className = "pin";
    pin.innerHTML = `<svg viewBox="-48 -48 96 96" aria-hidden="true"><defs><radialGradient id="${beam}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="44"><stop offset=".15" stop-color="#1a7bf2" stop-opacity=".55"/><stop offset="1" stop-color="#1a7bf2" stop-opacity="0"/></radialGradient></defs><path fill="url(#${beam})"/><circle r="7"/></svg>`;
    pin.querySelector("path")?.setAttribute("d", cone());
    return pin;
  };
  const pin = pinned("beam");
  pin.classList.add(...WAITING);
  pin.style.rotate = `${90 - ((me.look + northOffset) * 180) / Math.PI}deg`;
  element.append(pin);
  const aimBeam = (): void => {
    for (const beam of element.querySelectorAll(".pin path")) beam.setAttribute("d", cone());
  };
  addEventListener("resize", aimBeam);

  let drawn: ReturnType<typeof chart> | null = null,
    small: ReturnType<typeof corner> | null = null,
    glass: HTMLElement | null = null,
    whole = false,
    fetching = false,
    inside = false,
    dragging = false,
    shrink = 0,
    hover = 0;
  const shown = () => drawn ?? small;
  const resize = (next: MapSize) => {
    if (next !== "small") begin();
    const grows = rank[next] > rank[see("map")];
    clearTimeout(shrink);
    show("map", next);
    input.layer("map", next === "large");
    if (next === "large") {
      shown()?.wide();
      if (phone) bring();
    }
    if (grows) element.dataset.map = next;
    else
      shrink = window.setTimeout(() => {
        element.dataset.map = see("map");
        if (phone && see("map") !== "large") letGo();
      }, SHRINK);
  };
  const settle = () => {
    clearTimeout(hover);
    hover = window.setTimeout(() => {
      if (!inside && !dragging && see("map") === "near") resize("small");
    }, 260);
  };
  const large = (big: boolean) => {
    if (big) resize("large");
    else {
      resize(inside ? "near" : "small");
      shown()?.back();
    }
  };
  const enter = (e: { pointerType: string }) => {
    if (e.pointerType !== "mouse") return;
    inside = true;
    clearTimeout(hover);
    hover = window.setTimeout(() => {
      if (inside && see("map") === "small") resize("near");
    }, 90);
  };
  const leave = (e: { pointerType: string }) => {
    if (e.pointerType === "mouse") {
      inside = false;
      settle();
    }
  };
  input.heard(() => {
    if (input.device() === "pad" && see("map") === "near") {
      inside = false;
      resize("small");
    }
  });
  const toggle = () => large(see("map") !== "large");
  let news = "";
  const tells = () => {
    if (!news || !world.shown() || world.tour()) return;
    note({ symbol: "door.left.hand.closed", says: news });
    news = "";
  };
  const visit = (plan: Plan, land?: boolean) => {
    if (playing.get().game !== "none") {
      if (see("map") === "large") large(false);
      note({ symbol: "", says: "No shortcuts during a game" }, 2600);
      return;
    }
    const goal = travel.to(plan, land);
    news = plan.says ?? "";
    shown()?.follow(goal);
    if (see("map") === "large") {
      inside = false;
      resize("small");
    }
  };
  input.on("map", toggle);
  input.on("home", () => shown()?.back());
  input.on("closer", () => shown()?.closer());
  input.on("wider", () => shown()?.wider());
  input.on("choose", () => shown()?.choose());
  let asked = false;
  const hands: Hands = {
    drag: (on) => {
      dragging = on;
      if (!on) settle();
    },
    visit,
    grow: () => resize("large"),
  };
  const attach = (): void => {
    pin.classList.remove(...WAITING);
    pin.style.rotate = "";
  };
  const load = async () => {
    if (asked) return;
    asked = true;
    if (phone) {
      const made = await import("./corner/minimap.ts");
      attach();
      small = made.corner(world, element, pin, hands);
      if (see("map") === "large") bring();
      return;
    }
    const made = await import("./map-view.ts");
    attach();
    drawn = made.chart(world, element, pin, hands);
  };
  const bring = (): void => {
    if (drawn || fetching || !small) return;
    fetching = true;
    import("./map-view.ts")
      .then((made) => {
        if (!small || see("map") !== "large") return;
        glass = document.createElement("div");
        glass.className = "absolute! inset-0";
        element.append(glass);
        whole = false;
        drawn = made.chart(world, element, pinned("beam-large"), hands, { into: glass, from: small.seen() });
        drawn.drawn(() => {
          whole = true;
          small?.rest();
        });
      })
      .catch((e: unknown) => console.warn("no large map", e))
      .finally(() => {
        fetching = false;
      });
  };
  const letGo = (): void => {
    if (!drawn) return;
    small?.wake(drawn.seen());
    drawn.end();
    glass?.remove();
    drawn = glass = null;
  };
  const begin = () => {
    load().catch((e: unknown) => console.warn("no map", e));
  };
  return {
    element,
    begin,
    step: (dt: number) => {
      tells();
      if (!drawn) small?.step(dt);
      else {
        drawn.step(dt);
        if (small && !whole) small.mirror(drawn.now());
      }
    },
    visit,
    home: () => shown()?.home(),
    end: () => {
      drawn?.end();
      small?.end();
      drawn = small = null;
    },
    toggle,
    enter,
    leave,
    close: () => {
      if (see("map") === "large") large(false);
    },
  };
};
export type MiniMap = ReturnType<typeof miniMap>;
