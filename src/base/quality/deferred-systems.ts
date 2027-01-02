import { z } from "zod";
import raw from "./deferred-systems.json" with { type: "json" };

const rows = z.strictObject({ lean: z.array(z.string()), usual: z.array(z.string()) }).parse(raw);
export const heldSystems = (lean: boolean, dream: number): readonly string[] =>
  lean && !dream ? rows.lean : rows.usual;
