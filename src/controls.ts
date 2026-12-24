export const padButtons = {
  Gamepad_FaceButton_Bottom: 0, Gamepad_FaceButton_Right: 1, Gamepad_FaceButton_Left: 2, Gamepad_FaceButton_Top: 3,
  Gamepad_LeftTriggerAxis: 6, Gamepad_RightTriggerAxis: 7, Gamepad_Special_Left: 8, Gamepad_Special_Right: 9,
  Gamepad_LeftThumbstick: 10, Gamepad_DPad_Up: 12, Gamepad_DPad_Down: 13, Gamepad_DPad_Left: 14, Gamepad_DPad_Right: 15, Touchpad: 17,
} as const;
const padSticks = { Gamepad_Left2D: 0, Gamepad_Right2D: 2 } as const;
export type PadKey = keyof typeof padButtons | keyof typeof padSticks;
export type Action = "walk" | "look" | "rise" | "sink" | "hurry" | "use" | "choose" | "swap" | "map" | "home" | "closer" | "wider" | "search" | "stats" | "later" | "earlier" | "season" | "help" | "close";
export interface Control { action: Action; is: "stick" | "hold" | "press"; says: string; keyboard: string[]; gamepad: PadKey[]; when?: "map"; hidden?: true }
export const controls: Control[] = [
  { action: "walk", is: "stick", says: "Walk", keyboard: ["KeyW:+y", "KeyA:-x", "KeyS:-y", "KeyD:+x"], gamepad: ["Gamepad_Left2D"] },
  { action: "look", is: "stick", says: "Look around", keyboard: ["ArrowLeft:-x", "ArrowUp:+y", "ArrowDown:-y", "ArrowRight:+x"], gamepad: ["Gamepad_Right2D"] },
  { action: "hurry", is: "hold", says: "Go faster", keyboard: ["ShiftLeft", "ShiftRight"], gamepad: ["Gamepad_LeftThumbstick", "Gamepad_FaceButton_Bottom"] },
  { action: "rise", is: "hold", says: "Go up", keyboard: ["Space"], gamepad: ["Gamepad_RightTriggerAxis"] },
  { action: "sink", is: "hold", says: "Go down", keyboard: ["KeyC"], gamepad: ["Gamepad_LeftTriggerAxis"] },
  { action: "swap", is: "press", says: "Today or solarpunk", keyboard: ["KeyT"], gamepad: ["Gamepad_FaceButton_Top"] },
  { action: "map", is: "press", says: "Large map", keyboard: ["KeyM"], gamepad: ["Gamepad_Special_Left", "Touchpad"] },
  { action: "choose", is: "press", says: "Large map: go there", keyboard: [], gamepad: ["Gamepad_FaceButton_Bottom"], when: "map" },
  { action: "home", is: "press", says: "Large map: back to me", keyboard: ["KeyB"], gamepad: ["Gamepad_FaceButton_Left"], when: "map" },
  { action: "use", is: "press", says: "Use", keyboard: ["KeyE"], gamepad: ["Gamepad_FaceButton_Left"], hidden: true },
  { action: "closer", is: "press", says: "Zoom the map in", keyboard: ["+", "="], gamepad: ["Gamepad_DPad_Up"] },
  { action: "wider", is: "press", says: "Zoom the map out", keyboard: ["-"], gamepad: ["Gamepad_DPad_Down"] },
  { action: "search", is: "press", says: "Search", keyboard: ["/"], gamepad: [] },
  { action: "stats", is: "press", says: "Statistics", keyboard: ["F3", "KeyN"], gamepad: ["Gamepad_DPad_Left"] },
  { action: "earlier", is: "press", says: "Earlier in the day", keyboard: ["["], gamepad: [] },
  { action: "later", is: "press", says: "Later in the day", keyboard: ["]"], gamepad: ["Gamepad_DPad_Right"] },
  { action: "season", is: "press", says: "Next season", keyboard: ["KeyY"], gamepad: [] },
  { action: "help", is: "press", says: "Controls", keyboard: ["KeyH", "F1", "?"], gamepad: ["Gamepad_Special_Right"] },
  { action: "close", is: "press", says: "Close", keyboard: ["Escape"], gamepad: ["Gamepad_FaceButton_Right"] },
];
export const mouse = [
  { symbol: "cursorarrow.click", says: "Go there", how: "Click" },
  { symbol: "cursorarrow.motionlines", says: "Look around", how: "Drag" },
  { symbol: "arrow.up.and.down", says: "Go forward or back", how: "Scroll" },
];
export const touch: typeof mouse = [
  { symbol: "hand.tap", says: "Go there", how: "Tap" },
  { symbol: "hand.draw", says: "Look around", how: "Drag, one or two fingers" },
  { symbol: "arrow.up.and.down", says: "Go forward or back", how: "Pinch" },
  { symbol: "arrow.up.left.and.down.right.magnifyingglass", says: "Zoom the map", how: "Pinch on the map" },
];

export type Source = "keyboard" | "pad";
type Pair = [number, number];
const held = new Set<string>(), down = new Set<PadKey>(), jobs = new Map<Action, () => void>(), heard = new Set<(s: Source) => void>();
const lent = new Set<"sheet" | "map">();
let source: Source = "keyboard", sticks: Record<keyof typeof padSticks, Pair> = { Gamepad_Left2D: [0, 0], Gamepad_Right2D: [0, 0] };
const use = (s: Source) => { if (s !== source) { source = s; heard.forEach((f) => f(s)); } };
const matches = (k: string, e: KeyboardEvent) => k.length === 1 ? e.key === k : e.code === k;
const fits = (c: Control) => !c.when || lent.has(c.when);
const by = (action: Action) => { const c = controls.find((one) => one.action === action); if (!c) throw new Error(`no control ${action}`); return c; };
addEventListener("keydown", (e) => {
  use("keyboard");
  held.add(e.code);
  if (e.code === "Space") e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const c = controls.find((one) => one.is === "press" && fits(one) && one.keyboard.some((k) => matches(k, e)));
  if (c && (c.action === "search" || /^F\d/.test(e.code))) e.preventDefault();
  if (c) jobs.get(c.action)?.();
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", () => held.clear());
addEventListener("pointerdown", () => use("keyboard"), true);

const keys = (action: Action): Pair => {
  const v = { x: 0, y: 0 };
  for (const k of by(action).keyboard) { const [code, way] = k.split(":"); if (held.has(code)) v[way[1] as "x" | "y"] = way[0] === "-" ? -1 : 1; }
  return [v.x, v.y];
};
const soft = (v: number) => Math.abs(v) > 0.15 ? v : 0, clip = (v: number) => Math.max(-1, Math.min(1, v));
const stick = (action: "walk" | "look"): Pair => {
  const [x, y] = keys(action), pad = by(action).gamepad.map((k) => sticks[k as keyof typeof padSticks]);
  return [clip(x + pad.reduce((s, p) => s + p[0], 0)), clip(y + pad.reduce((s, p) => s + p[1], 0))];
};
export const input = {
  get source() { return source; },
  get down(): ReadonlySet<PadKey> { return down; },
  get left(): Pair { return sticks.Gamepad_Left2D; },
  on: (action: Action, job: () => void) => { jobs.set(action, job); },
  heard: (f: (s: Source) => void) => { heard.add(f); },
  lend: (to: "sheet" | "map", on: boolean) => { if (on) lent.add(to); else lent.delete(to); },
  read: (still: boolean) => {
    const pad = still ? null : navigator.getGamepads().find((p) => p), was = new Set(down), level = (k: PadKey) => k in padButtons ? pad?.buttons[padButtons[k as keyof typeof padButtons]]?.value ?? 0 : 0;
    down.clear();
    for (const [k, at] of Object.entries(padSticks) as [keyof typeof padSticks, number][]) {
      sticks[k] = [soft(pad?.axes[at] ?? 0), -soft(pad?.axes[at + 1] ?? 0)];
      if (sticks[k][0] || sticks[k][1]) down.add(k);
    }
    for (const k of Object.keys(padButtons) as PadKey[]) if (level(k) > 0.3) down.add(k);
    if (down.size) use("pad");
    for (const c of controls) if (c.is === "press" && fits(c) && c.gamepad.some((k) => down.has(k) && !was.has(k)) && (!lent.has("sheet") || c.action === "help" || c.action === "close")) jobs.get(c.action)?.();
    const hold = (action: Action) => { const c = by(action); return Math.max(c.keyboard.some((k) => held.has(k)) ? 1 : 0, ...c.gamepad.map(level)); };
    if (lent.has("sheet")) return { walk: [0, 0] as Pair, look: [0, 0] as Pair, up: 0, hurry: false };
    return { walk: lent.has("map") && source === "pad" ? [0, 0] as Pair : stick("walk"), look: stick("look"), up: hold("rise") - hold("sink"), hurry: hold("hurry") > 0.3 };
  },
};
