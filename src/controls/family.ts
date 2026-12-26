import type { PadKey } from "./resolve.ts";

export type Family = "playstation" | "xbox" | "nintendo" | "plain";
export interface Pad { family: Family; says: string }
type Glyph = readonly [symbol: string, name: string];

const vendors: Record<number, Family> = { 0x054c: "playstation", 0x045e: "xbox", 0x057e: "nintendo" };
const names: [RegExp, Family][] = [[/dualsense|dualshock|playstation/i, "playstation"], [/xbox|x-box|xinput/i, "xbox"], [/nintendo|joy-con|pro controller|switch/i, "nintendo"]];
const dualsense = [0x0ce6, 0x0df2], dualshock = [0x05c4, 0x09cc];
export const padOf = (id: string): Pad => {
  const [, vendor, product] = /vendor: ([0-9a-f]{4}) product: ([0-9a-f]{4})/i.exec(id) ?? /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id) ?? [], made = parseInt(product, 16);
  const family = vendors[parseInt(vendor, 16)] ?? names.find(([name]) => name.test(id))?.[1] ?? "plain";
  if (family === "playstation") return { family, says: dualsense.includes(made) || /dualsense/i.test(id) ? "DualSense" : dualshock.includes(made) || /dualshock/i.test(id) ? "DualShock 4" : "PlayStation controller" };
  return { family, says: { xbox: "Xbox controller", nintendo: "Nintendo controller", plain: "Controller" }[family] };
};

const playstation: Record<PadKey, Glyph> = {
  Gamepad_FaceButton_Bottom: ["xmark.circle", "Cross"], Gamepad_FaceButton_Right: ["circle.circle", "Circle"],
  Gamepad_FaceButton_Left: ["square.circle", "Square"], Gamepad_FaceButton_Top: ["triangle.circle", "Triangle"],
  Gamepad_LeftShoulder: ["l1.button.roundedbottom.horizontal", "L1"], Gamepad_RightShoulder: ["r1.button.roundedbottom.horizontal", "R1"], Gamepad_LeftTriggerAxis: ["l2.button.roundedtop.horizontal", "L2"], Gamepad_RightTriggerAxis: ["r2.button.roundedtop.horizontal", "R2"],
  Gamepad_Special_Left: ["rectangle.on.rectangle.button.angledtop.vertical.left", "Create"], Gamepad_Special_Right: ["line.3.horizontal.circle", "Options"],
  Gamepad_LeftThumbstick: ["l.joystick.press.down", "Press the left stick"], Gamepad_Left2D: ["l.joystick", "Left stick"], Gamepad_Right2D: ["r.joystick", "Right stick"], Gamepad_RightThumbstick: ["r.joystick.press.down", "Press the right stick"],
  Gamepad_DPad_Up: ["dpad.up.filled", "Up"], Gamepad_DPad_Down: ["dpad.down.filled", "Down"], Gamepad_DPad_Left: ["dpad.left.filled", "Left"], Gamepad_DPad_Right: ["dpad.right.filled", "Right"], Touchpad: ["hand.tap", "Touchpad"],
};
const { Touchpad: _, ...common } = playstation;
const xbox: typeof common = {
  ...common,
  Gamepad_FaceButton_Bottom: ["a.circle", "A"], Gamepad_FaceButton_Right: ["b.circle", "B"], Gamepad_FaceButton_Left: ["x.circle", "X"], Gamepad_FaceButton_Top: ["y.circle", "Y"],
  Gamepad_LeftShoulder: ["lb.button.roundedbottom.horizontal", "LB"], Gamepad_RightShoulder: ["rb.button.roundedbottom.horizontal", "RB"], Gamepad_LeftTriggerAxis: ["lt.button.roundedtop.horizontal", "LT"], Gamepad_RightTriggerAxis: ["rt.button.roundedtop.horizontal", "RT"],
  Gamepad_Special_Left: ["rectangle.on.rectangle.circle", "View"], Gamepad_Special_Right: ["line.3.horizontal.circle", "Menu"],
};
const nintendo: typeof common = {
  ...common,
  Gamepad_FaceButton_Bottom: ["b.circle", "B"], Gamepad_FaceButton_Right: ["a.circle", "A"], Gamepad_FaceButton_Left: ["y.circle", "Y"], Gamepad_FaceButton_Top: ["x.circle", "X"],
  Gamepad_LeftShoulder: ["l.button.roundedbottom.horizontal", "L"], Gamepad_RightShoulder: ["r.button.roundedbottom.horizontal", "R"], Gamepad_LeftTriggerAxis: ["zl.button.roundedtop.horizontal", "ZL"], Gamepad_RightTriggerAxis: ["zr.button.roundedtop.horizontal", "ZR"],
  Gamepad_Special_Left: ["minus.circle", "Minus"], Gamepad_Special_Right: ["plus.circle", "Plus"],
};
export const glyphs: Record<Family, Partial<typeof playstation>> = { playstation, xbox, nintendo, plain: xbox };
const BLUE = "#2e8cfa", RED = "#f9453a", GREEN = "#2aa94b", hues = (bottom: string, right: string, left: string, top: string): Partial<Record<PadKey, string>> => ({ Gamepad_FaceButton_Bottom: bottom, Gamepad_FaceButton_Right: right, Gamepad_FaceButton_Left: left, Gamepad_FaceButton_Top: top });
/** The four round buttons in the colours they have on the controller itself, dark enough to read on white. Those of Nintendo have none. */
export const tones: Record<Family, Partial<Record<PadKey, string>>> = { playstation: hues(BLUE, RED, "#e0559f", GREEN), xbox: hues(GREEN, RED, BLUE, "#b68d21"), nintendo: {}, plain: {} };
export const logos: Record<Family, string> = { playstation: "playstation.logo", xbox: "xbox.logo", nintendo: "gamecontroller.fill", plain: "gamecontroller.fill" };
export const isPadKey = (k: string): k is PadKey => Object.hasOwn(playstation, k);
export const keyOn = (family: Family, keys: readonly string[] = []) => keys.filter(isPadKey).find((k) => k !== "Touchpad" && glyphs[family][k]);
