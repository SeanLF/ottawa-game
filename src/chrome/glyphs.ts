import type { PadKey } from "../controls";

export const glyph: Record<PadKey, [symbol: string, name: string]> = {
  Gamepad_FaceButton_Bottom: ["xmark.circle", "Cross"], Gamepad_FaceButton_Right: ["circle.circle", "Circle"],
  Gamepad_FaceButton_Left: ["square.circle", "Square"], Gamepad_FaceButton_Top: ["triangle.circle", "Triangle"],
  Gamepad_LeftTriggerAxis: ["l2.button.roundedtop.horizontal", "L2"], Gamepad_RightTriggerAxis: ["r2.button.roundedtop.horizontal", "R2"],
  Gamepad_Special_Left: ["rectangle.on.rectangle.button.angledtop.vertical.left", "Create"], Gamepad_Special_Right: ["line.3.horizontal.button.angledtop.vertical.right", "Options"],
  Gamepad_LeftThumbstick: ["l.joystick.press.down", "Press the left stick"], Gamepad_Left2D: ["l.joystick", "Left stick"], Gamepad_Right2D: ["r.joystick", "Right stick"],
  Gamepad_DPad_Up: ["dpad.up.filled", "Up"], Gamepad_DPad_Down: ["dpad.down.filled", "Down"], Gamepad_DPad_Left: ["dpad.left.filled", "Left"], Gamepad_DPad_Right: ["dpad.right.filled", "Right"], Touchpad: ["hand.tap", "Touchpad"],
};
export const symbol = (name: string, label = "") => {
  const e = document.createElement("i");
  e.className = "sf";
  e.style.setProperty("--symbol", `url("/symbols/${name}.png")`);
  if (label) { e.role = "img"; e.ariaLabel = label; } else e.ariaHidden = "true";
  return e;
};
export const button = (key: PadKey) => symbol(...glyph[key]);
const caps: Record<string, string> = { ArrowLeft: "←", ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→", ShiftLeft: "Shift", ShiftRight: "Shift", Escape: "Esc" };
export const cap = (code: string) => {
  const k = code.length > 1 ? code.split(":")[0] : code, e = document.createElement("kbd");
  e.textContent = caps[k] ?? k.replace(/^Key/, "");
  return e;
};
