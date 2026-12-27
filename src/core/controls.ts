import {
  type Control,
  controlSets,
  type PadButton,
  padButtons,
  type PadKey,
  type PadStick,
  padSticks,
  pressOf,
  type Remapping,
  remapping,
  resolve,
} from "../controls/resolve.ts";
import { fitted } from "../controls/console.ts";
import { padOf } from "../controls/family.ts";
import { type Spot, stirred, taken } from "../controls/hand.ts";
import { holderOf } from "../controls/holder.ts";
import { latch, loose } from "../controls/latch.ts";
import raw from "../controls/sets.json" with { type: "json" };
import glass from "../controls/touch.json" with { type: "json" };
import games from "../games/games.json" with { type: "json" };

export type { Control, PadKey };
export const mouse = [
  { symbol: "cursorarrow.click", says: "Go there", how: "Click" },
  { symbol: "cursorarrow.motionlines", says: "Look around", how: "Drag" },
  { symbol: "arrow.up.left.and.down.right.magnifyingglass", says: "Zoom", how: "Scroll or pinch" },
];
export const touch = glass;

const LONG = 250,
  ROOM = "base",
  LAYERS = [
    "riding",
    "fighter",
    "photo",
    "map",
    "find",
    "tell",
    "world",
    "sheet",
    "menu",
    "newer",
    "dogfight",
    "tennis",
    "armed",
    ...Object.keys(games),
    "dial",
    "wheel",
    "thumb",
    "over",
    "verdict",
    "died",
    "sizing",
    "who",
    "cover",
  ],
  FIELDS = ["search", "tell"];
const sets = controlSets.parse(raw),
  known = new Set(Object.values(sets).flatMap((s) => s.controls.map((c) => c.action)));
const own = (): Remapping => {
  try {
    const mine = remapping.parse(JSON.parse(localStorage.getItem("controls") ?? "{}"));
    for (const layers of [[], ...LAYERS.map((l) => [l])]) resolve(sets, ROOM, layers, mine);
    return mine;
  } catch (e) {
    console.warn("saved keys do not fit, using the standard ones", e);
    return {};
  }
};
const mine = own();
export const layered = (...layers: string[]) => resolve(sets, ROOM, layers, mine);

export type Device = "mouse" | "touch" | "pad";
type Pair = [number, number];
const down = new Set<PadKey>(),
  stale = new Set<PadButton>(),
  counts = new Map<string, number>(),
  jobs = new Map<string, () => unknown>(),
  heard = new Set<() => void>();
let held: Gamepad | null = null,
  pad = padOf("DualSense"),
  device: Device = matchMedia("(hover: none)").matches ? "touch" : "mouse",
  trail: Spot[] = [],
  layers: string[] = [],
  active = layered(),
  sticks: Record<PadStick, Pair> = { Gamepad_Left2D: [0, 0], Gamepad_Right2D: [0, 0] };
const tell = () => heard.forEach((f) => f());
const use = (d: Device) => {
  trail = [];
  if (d !== device) {
    device = d;
    tell();
  }
};
const press = (key: string, fits: (c: Control) => boolean) => {
  const found = pressOf(active, fits),
    c = found?.does,
    job = found && !found.waits ? jobs.get(found.does.action) : undefined;
  counts.set(key, performance.now() + (job && job() !== false ? LONG : 0));
  return c;
};
const counting = (key: string) => (counts.get(key) ?? Infinity) <= performance.now();
/** A shortcut of the Mac, a screenshot above all, is not a hand on the keyboard. */
addEventListener(
  "keydown",
  (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key !== "Shift") use("mouse");
  },
  true,
);
addEventListener("keydown", (e) => {
  if (e.code === "Space") e.preventDefault();
  if (e.code === "Tab") {
    if (document.activeElement !== document.body) return;
    e.preventDefault();
  }
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  ended.delete(e.code);
  const c = press(e.code, (one) => one.keyboard.some((k) => (k.length === 1 ? e.key === k : e.code === k)));
  if (c && (FIELDS.includes(c.action) || /^F\d/.test(e.code))) e.preventDefault();
});
/** A key let go stays down for one whole frame, so the shortest tap is seen even when a frame takes long. */
const ended = new Map<string, number>();
let frames = 0;
addEventListener("keyup", (e) => {
  if (counts.has(e.code)) ended.set(e.code, frames + 1);
});
addEventListener("blur", () => {
  counts.clear();
  ended.clear();
  thumb.on.clear();
  thumb.at = [0, 0];
  thumb.far = false;
});
/** Who has a keyboard or a controller at a tablet still looks around and taps with a finger. That alone does not bring the buttons for the thumbs back: only a finger where the stick lies does, or one after a while without a key. */
const KEYS = 20_000;
let keyed = -Infinity,
  mice = matchMedia("(hover: hover)").matches;
const thumbs = (e: PointerEvent): boolean =>
  device === "touch" ||
  performance.now() - keyed > KEYS ||
  (e.target instanceof HTMLCanvasElement && e.clientX < innerWidth * 0.3 && e.clientY > innerHeight * 0.6);
addEventListener(
  "keydown",
  () => {
    keyed = performance.now();
  },
  true,
);
addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType === "mouse") {
      mice = true;
      use("mouse");
    } else if (thumbs(e)) use("touch");
  },
  true,
);
addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "mouse" || device === "mouse") return;
    const next = stirred(
      trail,
      { x: e.clientX, y: e.clientY, at: e.timeStamp },
      Object.keys(padSticks).some((k) => down.has(k as PadStick)),
    );
    trail = next.trail;
    if (next.real) {
      mice = true;
      use("mouse");
    }
  },
  true,
);

const level = (k: string) => (k in padButtons ? (held?.buttons[padButtons[k as PadButton]]?.value ?? 0) : 1);
const LET_GO = 0.05;
const soft = (v: number) => (Math.abs(v) > 0.15 ? v : 0),
  clip = (v: number) => Math.max(-1, Math.min(1, v));
/** On a screen without keys: the stick under his left thumb, whether he pushes it over its edge, and the buttons he holds, each with the key it stands for. */
const thumb = { at: [0, 0] as Pair, far: false, on: new Map<string, string | null>() };
const stick = (action: string): Pair => {
  const c = active.find((one) => one.action === action),
    sum = action === "walk" && c ? { x: thumb.at[0], y: thumb.at[1] } : { x: 0, y: 0 };
  for (const k of [...(c?.keyboard ?? []), ...(c?.gamepad ?? [])]) {
    const [code, way] = k.split(":");
    if (code in padSticks) {
      const [x, y] = sticks[code as PadStick];
      sum.x += x;
      sum.y += y;
    } else if (counting(code)) sum[way[1] as "x" | "y"] += (way[0] === "-" ? -1 : 1) * level(code);
  }
  return [clip(sum.x), clip(sum.y)];
};
const hold = (action: string) => {
  const c = active.find((one) => one.action === action);
  return Math.max(
    Number(!!c && (thumb.on.get(action) === null || (action === "hurry" && thumb.far))),
    ...(c?.keyboard ?? []).map((k) => Number(counting(k))),
    ...(c?.gamepad ?? []).map((k) => (counting(k) ? level(k as PadKey) : 0)),
  );
};
let running = loose;
export const input = {
  device: () => device,
  /** Whether there is a mouse or a trackpad. A tablet with only a keyboard turns him by finger. */
  mice: () => mice,
  /** Whether he runs: a tap of the key keeps him running until he stops. */
  hurries: () => running.on,
  /** He runs no more, until he presses the key again. */
  walks: (): void => {
    running = loose;
  },
  family: () => pad.family,
  pad: () => pad.says,
  touchpad: () => (held?.buttons.length ?? 0) > padButtons.Touchpad,
  /** The controller that gave the last input, or null when that came from keys, mouse or touch. */
  holder: () => (device === "pad" ? held : null),
  get active(): readonly Control[] {
    return active;
  },
  get layers(): readonly string[] {
    return layers;
  },
  get down(): ReadonlySet<PadKey> {
    return down;
  },
  stick,
  hold,
  /** Whether its key or button is down at this moment, however short that is: `hold` waits until it is no tap any more. */
  pushed: (action: string): boolean => {
    const c = active.find((one) => one.action === action);
    return thumb.on.has(action) || (c !== undefined && [...c.keyboard, ...c.gamepad].some((k) => counts.has(k)));
  },
  /** The stick on the glass. */
  thumb: (at: Pair, far: boolean): void => {
    thumb.at = at;
    thumb.far = far;
  },
  /** A button on the glass is the key of its action, so everything behind it is the same. An action without a key is held as it is. */
  finger: (action: string, on: boolean): void => {
    const was = thumb.on.get(action),
      key = active.find((one) => one.action === action)?.keyboard[0] ?? null;
    if (!on) {
      thumb.on.delete(action);
      if (was && counts.has(was)) ended.set(was, frames + 1);
      return;
    }
    thumb.on.set(action, key);
    if (key) {
      ended.delete(key);
      press(key, (one) => one.keyboard.includes(key));
    }
  },
  on: (action: string, job: () => unknown) => {
    if (!known.has(action)) throw new Error(`no control ${action}`);
    jobs.set(action, job);
  },
  run: (action: string): unknown => jobs.get(action)?.(),
  heard: (f: () => void) => {
    heard.add(f);
  },
  layer: (name: string, on: boolean) => {
    if (layers.includes(name) === on) return;
    if (on) for (const k of Object.keys(padButtons) as PadButton[]) if (level(k) > LET_GO) stale.add(k);
    layers = on ? [...layers, name] : layers.filter((l) => l !== name);
    active = fitted(layered(...layers), pad.family, layers, mine);
    tell();
  },
  read: (still: boolean) => {
    const all = still ? [] : navigator.getGamepads().filter((p) => p !== null),
      was = new Set(down);
    held = holderOf(all, held);
    frames += 1;
    for (const [code, last] of ended)
      if (frames > last) {
        ended.delete(code);
        counts.delete(code);
      }
    down.clear();
    for (const [k, at] of Object.entries(padSticks) as [PadStick, number][]) {
      sticks[k] = [soft(held?.axes[at] ?? 0), -soft(held?.axes[at + 1] ?? 0)];
      if (sticks[k][0] || sticks[k][1]) down.add(k);
    }
    for (const k of Object.keys(padButtons) as PadButton[]) if (level(k) > 0.3) down.add(k);
    if (down.size && held) {
      const now = padOf(held.id),
        other = now.says !== pad.says;
      if (now.family !== pad.family) active = fitted(layered(...layers), now.family, layers, mine);
      pad = now;
      if (other && device === "pad") tell();
      keyed = performance.now();
      if (taken(was, down)) use("pad");
    }
    for (const k of was) if (!down.has(k)) counts.delete(k);
    for (const k of stale) if (level(k) <= LET_GO) stale.delete(k);
    for (const k of down) if (!was.has(k) && !stale.has(k as PadButton)) press(k, (c) => c.gamepad.includes(k));
    const walk = stick("walk"),
      up = hold("rise") - hold("sink");
    running = latch(
      running,
      hold("hurry") > 0.3,
      Math.max(Math.hypot(...walk), Math.abs(up)) > 0.3,
      performance.now() / 1000,
    );
    return { walk, look: stick("look"), up, hurry: running.on };
  },
};
