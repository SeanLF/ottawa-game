import { z } from "zod";
import repaints from "./repaints.json" with { type: "json" };

export const paintNow = (paint: string): string =>
  (repaints as Readonly<Record<string, string>>)[paint.toLowerCase()] ?? paint;
export const savedPaint = z.string().transform(paintNow);
