import { z } from "zod";
import { STYLES } from "../cities/city.ts";
import table from "../games/games.json" with { type: "json" };
import flyers from "../fly/flyers.json" with { type: "json" };
import rides from "../player/rides.json" with { type: "json" };
import { recipe } from "../you/recipe.ts";
import { PUBLIC } from "./ways.ts";

const shown = z.object({
  transit: z.boolean().default(true),
  cars: z.boolean(),
  bikes: z.boolean(),
  people: z.boolean(),
});
export { STYLES };
export const shape = z.object({
  style: z.enum(STYLES).default("today"),
  now: z.boolean().default(false),
  month: z.number().min(1).max(12).multipleOf(1).default(7),
  hour: z.number().min(0).max(24).default(9.6),
  layers: z.object({ today: shown, solarpunk: shown }).default({
    today: { transit: true, cars: true, bikes: true, people: true },
    solarpunk: { transit: true, cars: false, bikes: true, people: true },
  }),
  camera: z.enum(["eyes", "shoulder", "photo"]).default("eyes"),
  ride: z.enum(Object.keys(rides) as (keyof typeof rides)[]).default("walk"),
  fly: z.enum(Object.keys(flyers) as (keyof typeof flyers)[]).default("arms"),
  game: z.enum(["none", ...(Object.keys(table) as (keyof typeof table)[])]).default("none"),
  mounties: z.boolean().default(true),
  /** Without it nobody gets hurt, nobody comes for him, and he holds nothing that could hurt somebody. Whoever comes to the public page asks for it first. */ crime:
    z.boolean().default(!PUBLIC),
  who: recipe,
  vibration: z.boolean().default(true),
});
export type State = z.infer<typeof shape>;
const change = z.object({
  clock: z.enum(["own", "city"]),
  resumes: z.boolean(),
  hands: z.enum(["none", "all"]),
  findsGuns: z.boolean(),
  needs: z.array(z.enum(["halls", "animals"])),
});
type Change = z.infer<typeof change>;
const GAMES = Object.fromEntries(Object.entries(table).map(([id, row]) => [id, change.parse(row)])) as Record<
  keyof typeof table,
  Change
>;
const NONE: Change = { clock: "city", resumes: true, hands: "all", findsGuns: false, needs: [] };
Object.freeze(NONE.needs);
Object.freeze(NONE);
export const gameOf = (game: State["game"]): Change => (game === "none" ? NONE : GAMES[game]);
const known = (of: z.ZodObject, all: object): object =>
  Object.fromEntries(Object.entries(all).filter(([k, v]) => k in of.shape && z.safeParse(of.shape[k], v).success));
/** What was saved, without the parts that do not fit any more. */
export const restoredAs = <S extends z.ZodObject>(of: S, was: object, asked: object = {}): z.infer<S> =>
  of.parse({ ...known(of, was), ...known(of, asked) });
export const restored = (was: object, asked: object): State => restoredAs(shape, was, asked);
