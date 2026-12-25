import { z } from "zod";
import table from "./games.json" with { type: "json" };

const kind = z.strictObject({ bitten: z.boolean(), hit: z.enum(["falls", "cured"]), shot: z.enum(["hurt", "spared"]), pace: z.number().positive(), reach: z.number().positive() });
const row = z.strictObject({ says: z.string().min(1), numbers: z.record(z.string(), z.number()), gaits: z.array(z.strictObject({ share: z.number().positive(), pace: z.number().positive() })).min(1).optional(), grows: z.array(z.tuple([z.number().nonnegative(), z.number().positive()])).min(1).optional(), kinds: z.record(z.string(), kind).optional(), comes: z.array(z.strictObject({ foot: z.number().int().nonnegative(), horse: z.number().int().nonnegative() })).min(1).optional(), gives: z.record(z.string(), z.strictObject({ leaves: z.number().int().positive(), says: z.string().min(1) })).optional() });
export type Kind = z.infer<typeof kind>;
export type Game = keyof typeof table;
export type Row = z.infer<typeof row>;
export const register = z.record(z.string(), row).parse(table) as Record<Game, Row>;
