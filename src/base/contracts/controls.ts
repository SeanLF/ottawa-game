import { z } from "zod";

export type Device = "mouse" | "touch" | "pad";
export type Family = "playstation" | "xbox" | "nintendo" | "plain";
export const padButtons = {
  Gamepad_FaceButton_Bottom: 0,
  Gamepad_FaceButton_Right: 1,
  Gamepad_FaceButton_Left: 2,
  Gamepad_FaceButton_Top: 3,
  Gamepad_LeftShoulder: 4,
  Gamepad_RightShoulder: 5,
  Gamepad_LeftTriggerAxis: 6,
  Gamepad_RightTriggerAxis: 7,
  Gamepad_Special_Left: 8,
  Gamepad_Special_Right: 9,
  Gamepad_LeftThumbstick: 10,
  Gamepad_RightThumbstick: 11,
  Gamepad_DPad_Up: 12,
  Gamepad_DPad_Down: 13,
  Gamepad_DPad_Left: 14,
  Gamepad_DPad_Right: 15,
  Touchpad: 17,
} as const;
export const padSticks = { Gamepad_Left2D: 0, Gamepad_Right2D: 2 } as const;
export type PadButton = keyof typeof padButtons;
export type PadStick = keyof typeof padSticks;
export type PadKey = PadButton | PadStick;
const ways = z.templateLiteral([
  z.enum(Object.keys(padButtons) as [PadButton, ...PadButton[]]),
  ":",
  z.enum(["+", "-"]),
  z.enum(["x", "y"]),
]);
const padKeys = [...Object.keys(padButtons), ...Object.keys(padSticks)] as [PadKey, ...PadKey[]];

export const PARTS = ["Moving", "Hands and rides", "Map and camera", "World", "Menu"] as const;
export const control = z.strictObject({
  action: z.string().regex(/^[a-z]+$/),
  is: z.enum(["stick", "hold", "press"]),
  says: z.string().min(1),
  keyboard: z.array(z.string().min(1)),
  gamepad: z.array(z.union([z.enum(padKeys), ways])),
  pad: z.string().min(1).optional(),
  hidden: z.literal(true).optional(),
  alone: z.literal(true).optional(),
  taps: z.string().optional(),
  part: z.enum(PARTS).optional(),
});
export type Control = z.infer<typeof control>;
