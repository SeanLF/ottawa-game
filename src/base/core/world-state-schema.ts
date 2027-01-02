import { z } from "zod";
import { recipe } from "../../play/character/appearance-recipe.ts";
import flyers from "../../play/flying/flyers.json" with { type: "json" };
import table from "../../play/games/games.json" with { type: "json" };
import rides from "../../play/player/rides.json" with { type: "json" };
import { STYLES } from "../contracts/city.ts";
import { BLADE_IDS, GUN_IDS } from "../contracts/hand.ts";
import moods from "./moods.json" with { type: "json" };
import { PUBLIC } from "./public-paths.ts";
import weathers from "./weathers.json" with { type: "json" };

const shown = z.object({
  transit: z.boolean().default(true),
  cars: z.boolean(),
  bikes: z.boolean(),
  people: z.boolean(),
});
export const shape = z.object({
  style: z.enum(STYLES).default("today"),
  now: z.boolean().default(false),
  month: z.number().min(1).max(12).multipleOf(1).default(7),
  weather: z.enum(["usual", ...weathers.map((w) => w.id)]).default("usual"),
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
  crime: z.boolean().default(!PUBLIC),
  who: recipe,
  vibration: z.boolean().default(true),
});
export type State = z.infer<typeof shape>;
export const moodName = z.enum(Object.keys(moods) as (keyof typeof moods)[]);
const HAND_IDS = ["empty", ...GUN_IDS, ...BLADE_IDS] as const;
export const handsSchema = z.union([z.enum(["none", "all"]), z.array(z.enum(HAND_IDS))]);
export type Hands = z.infer<typeof handsSchema>;
const change = z.object({
  mood: moodName,
  clock: z.enum(["own", "city"]),
  resumes: z.boolean(),
  hands: handsSchema,
  findsGuns: z.boolean(),
  needs: z.array(z.enum(["halls", "animals"])),
});
type Change = z.infer<typeof change>;
const GAMES = Object.fromEntries(Object.entries(table).map(([id, row]) => [id, change.parse(row)])) as Record<
  keyof typeof table,
  Change
>;
const NONE: Change = { mood: "calm", clock: "city", resumes: true, hands: "all", findsGuns: false, needs: [] };
Object.freeze(NONE.needs);
Object.freeze(NONE);
export const gameOf = (game: State["game"]): Change => (game === "none" ? NONE : GAMES[game]);
const known = (of: z.ZodObject, all: object): object =>
  Object.fromEntries(Object.entries(all).filter(([k, v]) => k in of.shape && z.safeParse(of.shape[k], v).success));
export const restoredAs = <S extends z.ZodObject>(of: S, was: object, asked: object = {}): z.infer<S> =>
  of.parse({ ...known(of, was), ...known(of, asked) });
export const restored = (was: object, asked: object): State => restoredAs(shape, was, asked);
