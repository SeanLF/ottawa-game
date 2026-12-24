import { cn } from "cn";
import type { CSSProperties } from "react";
import type { PadKey } from "../controls";
import { keyName } from "../controls/resolve.ts";
import { Kbd } from "./ui/kbd";
import { useView } from "./view";

export const glyph: Record<PadKey, [symbol: string, name: string]> = {
  Gamepad_FaceButton_Bottom: ["xmark.circle", "Cross"], Gamepad_FaceButton_Right: ["circle.circle", "Circle"],
  Gamepad_FaceButton_Left: ["square.circle", "Square"], Gamepad_FaceButton_Top: ["triangle.circle", "Triangle"],
  Gamepad_LeftTriggerAxis: ["l2.button.roundedtop.horizontal", "L2"], Gamepad_RightTriggerAxis: ["r2.button.roundedtop.horizontal", "R2"],
  Gamepad_Special_Left: ["rectangle.on.rectangle.button.angledtop.vertical.left", "Create"], Gamepad_Special_Right: ["line.3.horizontal.button.angledtop.vertical.right", "Options"],
  Gamepad_LeftThumbstick: ["l.joystick.press.down", "Press the left stick"], Gamepad_Left2D: ["l.joystick", "Left stick"], Gamepad_Right2D: ["r.joystick", "Right stick"],
  Gamepad_DPad_Up: ["dpad.up.filled", "Up"], Gamepad_DPad_Down: ["dpad.down.filled", "Down"], Gamepad_DPad_Left: ["dpad.left.filled", "Left"], Gamepad_DPad_Right: ["dpad.right.filled", "Right"], Touchpad: ["hand.tap", "Touchpad"],
};
export const isPadKey = (k: string): k is PadKey => Object.hasOwn(glyph, k);
export const Sf = ({ name, label, className, ref }: { name: string; label?: string; className?: string; ref?: (e: HTMLElement | null) => void }) => (
  <i ref={ref} className={cn("sf size-5", className)} style={{ "--symbol": `url("/symbols/${name}.png")` } as CSSProperties} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />
);
export const PadGlyph = ({ k, className }: { k: PadKey; className?: string }) => <Sf name={glyph[k][0]} label={glyph[k][1]} className={className} />;
const caps: Record<string, string> = { ArrowLeft: "←", ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→", ShiftLeft: "Shift", ShiftRight: "Shift", Escape: "Esc" };
export const cap = (k: string) => caps[keyName(k)] ?? keyName(k).replace(/^Key/, "");
export const Cue = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), k = useView("keys").find((c) => c.action === action)?.gamepad[0];
  return device === "pad" && k && isPadKey(k) ? <PadGlyph k={k} className={className} /> : null;
};
export const Keys = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), k = useView("keys").find((c) => c.action === action)?.keyboard[0];
  return device === "mouse" && k ? <Kbd className={className}>{cap(k)}</Kbd> : <Cue action={action} className={className} />;
};
