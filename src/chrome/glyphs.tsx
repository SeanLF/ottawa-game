import { cn } from "cn";
import type { CSSProperties } from "react";
import { layered, type PadKey } from "../controls";
import { glyphs, keyOn } from "../controls/family.ts";
import { keyName } from "../controls/resolve.ts";
import { Kbd } from "./ui/kbd";
import { useView } from "./view";

const symbols = import.meta.glob<string>("./symbols/*.png", { query: "?inline", import: "default", eager: true });
export const Sf = ({ name, label, className, ref }: { name: string; label?: string; className?: string; ref?: (e: SVGSVGElement | null) => void }) => (
  <svg viewBox="0 0 1 1" ref={ref} className={cn("sf size-5", className)} style={{ "--symbol": `url("${symbols[`./symbols/${name}.png`]}")` } as CSSProperties} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}><rect width="1" height="1" /></svg>
);
export const PadGlyph = ({ k, className }: { k: PadKey; className?: string }) => { const glyph = glyphs[useView("family")][k]; return glyph ? <Sf name={glyph[0]} label={glyph[1]} className={className} /> : null; };
const caps: Record<string, string> = { ArrowLeft: "←", ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→", ShiftLeft: "Shift", ShiftRight: "Shift", Escape: "Esc" };
export const cap = (k: string) => caps[keyName(k)] ?? keyName(k).replace(/^Key/, "");
export const Cue = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), k = keyOn(useView("family"), useView("keys").find((c) => c.action === action)?.gamepad);
  return device === "pad" && k ? <PadGlyph k={k} className={className} /> : null;
};
export const Keys = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), k = useView("keys").find((c) => c.action === action)?.keyboard[0];
  return device === "mouse" && k ? <Kbd className={className}>{cap(k)}</Kbd> : <Cue action={action} className={className} />;
};
export const Cues = ({ actions, className }: { actions: string[]; className?: string }) => {
  const all = useView("keys");
  return <ul className={className}>{actions.map((action) => { const c = all.find((one) => one.action === action), keys = [...new Set(c?.gamepad.map((k) => k.split(":")[0] as PadKey))]; return c && <li key={action} className="flex items-center gap-1">{(c.is === "stick" ? keys : keys.slice(0, 1)).map((k) => <PadGlyph key={k} k={k} />)}{c.says}</li>; })}</ul>;
};
const deeper = [...layered("sheet"), ...layered("world")], big = "size-6.5 align-middle";
export const Slot = ({ action }: { action: string }) => {
  const pad = useView("device") === "pad", family = useView("family"), all = [...useView("keys"), ...deeper].filter((c) => c.action === action);
  if (pad) {
    const keys = all.flatMap((c) => c.gamepad), k = keyOn(family, keys);
    return k ? <PadGlyph k={k} className={big} /> : keys.some((one) => one.startsWith("Gamepad_DPad")) ? <Sf name="dpad" label="D-pad" className={big} /> : null;
  }
  const c = all.find((one) => one.keyboard.length);
  return <span className="inline-flex gap-1 align-middle">{c?.keyboard.slice(0, c.is === "stick" ? 4 : 1).map((k) => <Kbd key={k} className="h-6 min-w-6 text-[13px] text-foreground">{cap(k)}</Kbd>)}</span>;
};
