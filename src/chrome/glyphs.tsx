import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";
import { layered, type PadKey } from "../controls";
import { fitted } from "../controls/console.ts";
import { type Family, glyphs, keyOn, tones } from "../controls/family.ts";
import { keyName } from "../controls/resolve.ts";
import type { Side } from "./guide.ts";
import { Kbd } from "./ui/kbd";
import { useView } from "./view";
import { PUBLIC } from "../ways.ts";
import { pictureOf } from "./open.ts";

/** Apple's symbols may not be passed on, so the public page draws free ones. */
const symbols: Record<string, string> = PUBLIC ? {} : import.meta.glob<string>("./symbols/*.png", { query: "?inline", import: "default", eager: true });
const symbolOf = (name: string): string => (PUBLIC ? pictureOf(name) : symbols[`./symbols/${name}.png`]);
export const Sf = ({ name, label, tone, className, ref }: { name: string; label?: string; tone?: string; className?: string; ref?: (e: SVGSVGElement | null) => void }) => (
  <svg viewBox="0 0 1 1" ref={ref} className={cn("sf size-5", className)} style={{ "--symbol": `url("${symbolOf(name)}")`, ...(tone && { color: tone }) } as CSSProperties} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}><rect width="1" height="1" /></svg>
);
/** The buttons of which the public page can draw a filled one. */
const CUT = /\.(?:circle|horizontal)\.fill$/;
/** `solid`: the filled one, for buttons, where a thin ring gets lost. */
export const PadGlyph = ({ k, solid = false, className }: { k: PadKey; solid?: boolean; className?: string }) => { const family = useView("family"), glyph = glyphs[family][k], full = glyph && `${glyph[0]}.fill`; return glyph ? <Sf name={solid && full && (PUBLIC ? CUT.test(full) : `./symbols/${full}.png` in symbols) ? full : glyph[0]} label={glyph[1]} tone={tones[family][k]} className={className} /> : null; };
const caps: Record<string, string> = { ArrowLeft: "←", ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→", ShiftLeft: "Shift", ShiftRight: "Shift", Escape: "Esc" };
export const cap = (k: string) => caps[keyName(k)] ?? keyName(k).replace(/^(Key|Digit)/, "");
export const Cue = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), k = keyOn(useView("family"), useView("keys").find((c) => c.action === action)?.gamepad);
  return device === "pad" && k ? <PadGlyph k={k} className={className} /> : null;
};
/** What one hand can do, on a pill: its buttons and one word. The word is the control's own unless another is given. */
export const Hint = ({ actions, says }: { actions: string[]; says?: string }) => {
  const all = useView("keys"), family = useView("family"), of = actions.map((a) => all.find((c) => c.action === a)).filter((c) => c !== undefined);
  return <span className="flex h-8 items-center gap-1.5 text-[0.8125rem] font-medium whitespace-nowrap">{of.map((c) => { const k = keyOn(family, c.gamepad); return k ? <PadGlyph key={c.action} k={k} className="size-5.5" /> : <Sf key={c.action} name="dpad" className="size-5.5" />; })}{says ?? of[0]?.says}</span>;
};
export const Shown = ({ on, className, children }: { on: boolean; className?: string; children: ReactNode }) => <span aria-hidden={!on} className={cn("flex transition-opacity duration-150", !on && "opacity-0", className)}>{children}</span>;
export const Keys = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), c = useView("keys").find((one) => one.action === action), key = c?.keyboard[0], click = !key && action === "fire", k = keyOn(useView("family"), c?.gamepad);
  if (device === "touch" || !(key || k)) return null;
  return <span className="inline-grid place-items-center *:col-start-1 *:row-start-1">{(key || click) && <Shown on={device === "mouse"}><Kbd className={className}>{key ? cap(key) : "Click"}</Kbd></Shown>}{k && <Shown on={device === "pad"}><PadGlyph k={k} className={className} /></Shown>}</span>;
};
export const Sign = ({ action, off = false, className }: { action: string; off?: boolean; className?: string }) => {
  const on = useView("device") === "pad" && !off, k = keyOn(useView("family"), useView("keys").find((c) => c.action === action)?.gamepad);
  return k ? <Shown on={on} className={cn("pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2", className)}><PadGlyph k={k} /></Shown> : null;
};
export const Cues = ({ actions, className }: { actions: string[]; className?: string }) => {
  const all = useView("keys");
  return <ul className={className}>{actions.map((action) => { const pair = all.filter((one) => action.split(" ").includes(one.action)), c = pair[0], keys = [...new Set(pair.flatMap((one) => one.gamepad.map((k) => k.split(":")[0] as PadKey)))]; return c && <li key={action} className="flex items-center gap-1">{(c.is === "stick" || pair.length > 1 ? keys : keys.slice(0, 1)).map((k) => <PadGlyph key={k} k={k} />)}{c.says}</li>; })}</ul>;
};
const deeper = (family: Family) => ["sheet", "world"].flatMap((l) => fitted(layered(l), family, [l])), big = "-my-0.5 size-[1.6em] align-middle";
/** The key or button of an action; of a stick on a keyboard one side alone, when asked. */
export const Slot = ({ action, side }: { action: string; side?: Side }) => {
  const device = useView("device"), pad = device === "pad", family = useView("family"), all = [...useView("keys"), ...deeper(family)].filter((c) => c.action === action);
  if (pad) {
    const keys = all.flatMap((c) => c.gamepad), k = keyOn(family, keys);
    return k ? <PadGlyph k={k} className={big} /> : keys.some((one) => one.startsWith("Gamepad_DPad")) ? <Sf name="dpad" label="D-pad" className={big} /> : null;
  }
  if (device === "touch") return null;
  const c = all.find((one) => one.keyboard.length);
  return <span className="inline-flex gap-1 align-middle">{c?.keyboard.filter((k) => !side || k.endsWith(side)).slice(0, c.is === "stick" ? 4 : 1).map((k) => <Kbd key={k} className="h-6 min-w-6 text-[0.8125rem] text-foreground">{cap(k)}</Kbd>)}</span>;
};
