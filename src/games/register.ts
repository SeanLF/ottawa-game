import { z } from "zod";
import table from "./games.json" with { type: "json" };

const row = z.strictObject({ says: z.string().min(1), numbers: z.record(z.string(), z.number()) });
export type Game = keyof typeof table;
export type Row = z.infer<typeof row>;
export const register = z.record(z.string(), row).parse(table) as Record<Game, Row>;
