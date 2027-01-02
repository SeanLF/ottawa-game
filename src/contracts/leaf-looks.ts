import { z } from "zod";
import raw from "./leaf-looks.json" with { type: "json" };

const number = z.number(),
  rgb = z.tuple([number, number, number]),
  schema = z.strictObject({
    light: z.strictObject({
      through: number,
      ambient: number,
      glow: number,
      bent: number,
      tint: rgb,
      inside: number.min(0).max(1),
    }),
    shadow: z.tuple([number, number]),
    far: z.strictObject({ tone: number, from: number, to: number }),
    green: z.strictObject({
      old: rgb,
      young: rgb,
      bright: number,
      vivid: number,
      sky: number,
      tone: number,
      tree: number,
    }),
    under: z.strictObject({ from: number, to: number, tint: rgb }),
    autumn: z
      .strictObject({
        light: z.tuple([number, number]),
        turn: z.strictObject({ sky: number, high: number, tone: number, tree: number, late: number }),
        ramp: z.array(z.tuple([number, rgb])).min(2),
      })
      .optional(),
  });
export type LeafLook = z.infer<typeof schema>;
export type LeafName = keyof typeof raw;
export const leafNames = Object.keys(raw) as [LeafName, ...LeafName[]];
export const leafLooks: Record<LeafName, LeafLook> = z.record(z.enum(leafNames), schema).parse(raw);
