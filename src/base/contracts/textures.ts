import { z } from "zod";
import raw from "./textures.json" with { type: "json" };

const row = z.strictObject({
  wide: z.number().positive(),
  source: z.string().min(1),
  licence: z.literal("CC0"),
});
const rows = z.record(z.string(), row).parse(raw);
export type PictureName = keyof typeof raw;
export const pictures = Object.keys(raw) as PictureName[];
export const pictureOf = (name: PictureName): (typeof rows)[string] => rows[name];
export const pictureWide = (name: PictureName): number => rows[name].wide;
