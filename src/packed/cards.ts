import { z } from "zod";
import raw from "./cards.json" with { type: "json" };

const cut = z.number().min(0).max(1);
export const cards = z
  .strictObject({
    packed: z.array(z.string()),
    beside: z.array(z.string()),
    cuts: z.strictObject({ seen: cut, shadow: cut }),
  })
  .parse(raw);
