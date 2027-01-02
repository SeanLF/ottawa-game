import { z } from "zod";
import { among, cityOf, LISTING } from "../../base/city-styles/city.ts";
import type { Hand } from "../../base/contracts/hand.ts";
import { gameOf, type State, shape } from "../../base/core/world-state-schema.ts";
import { isYoung } from "../../play/character/age-limits.ts";
import type { Age } from "../../play/character/ages.ts";
import { MOVES } from "../../play/emotes/emote-table.ts";
import flyers from "../../play/flying/flyers.json" with { type: "json" };
import { register } from "../../play/games/game-table.ts";
import { GUNS, isGun } from "../../play/games/zombies/guns.ts";
import { type ArmId, BLADES, isArm } from "../../play/melee/blades.ts";
import rides from "../../play/player/rides.json" with { type: "json" };
import table from "./wheel.json" with { type: "json" };

const HANDS = ["empty", ...GUNS, ...BLADES] as const;

const slot = z
  .strictObject({
    id: z.string().min(1),
    about: z.string().min(1).max(90),
    called: z.partialRecord(shape.shape.style.unwrap(), z.string().min(1)).optional(),
    told: z.partialRecord(shape.shape.style.unwrap(), z.string().min(1).max(90)).optional(),
    not: z.array(shape.shape.style.unwrap()).optional(),
    instead: z.string().optional(),
    says: z.string().min(1).optional(),
    symbol: z.string().min(1),
    hand: z.enum(HANDS).optional(),
    move: z.enum(MOVES).optional(),
    run: z.string().optional(),
    found: z.array(z.string().min(1)).min(1).optional(),
    where: z.string().min(1).max(90).optional(),
    roams: z.union([z.literal(true), z.enum(["snow", "school", "collection"])]).optional(),
    at: z.tuple([z.number(), z.number()]).optional(),
    set: z
      .strictObject({
        ride: shape.shape.ride.unwrap().optional(),
        style: shape.shape.style.unwrap().optional(),
        game: shape.shape.game.unwrap().optional(),
        camera: shape.shape.camera.unwrap().optional(),
        fly: shape.shape.fly.unwrap().optional(),
      })
      .optional(),
  })
  .refine(
    (s) => [s.hand, s.run, s.set ?? s.found, s.move].filter((v) => v !== undefined).length === 1,
    "a slot does one thing",
  )
  .refine(
    (s) => (s.found === undefined) === (s.where === undefined),
    "what he has to find says where, nothing else does",
  );
const wheel = z.strictObject({
  pages: z
    .array(
      z.strictObject({
        says: z.string().min(1),
        carried: z.boolean().default(true),
        slots: z.union([z.literal("cities"), z.array(slot).min(2).max(21)]),
      }),
    )
    .min(1),
  quick: z.array(z.string()).length(8),
});
export type Slot = z.infer<typeof slot> & {
  says: string;
  own?: { model: string; paint: string };
};
const names: Record<string, string> = {
  ...Object.fromEntries(Object.entries(rides).map(([id, { label }]) => [id, label])),
  ...Object.fromEntries(Object.entries(flyers).map(([id, { label }]) => [id, label])),
  ...Object.fromEntries(Object.entries(register).map(([id, { says }]) => [id, says])),
};
const { pages: raw, quick } = wheel.parse(table);
const cities = LISTING.map(({ id, says, symbol, about }) =>
  slot.parse({ id, says, symbol, about, set: { style: id } }),
);
export const pages = raw.map(({ says, carried, slots }) => ({
  says,
  carried,
  slots: (slots === "cities" ? cities : slots).map((s): Slot => ({ ...s, says: s.says ?? names[s.id] ?? s.id })),
}));
export const all = new Map(pages.flatMap(({ slots }) => slots.map((s) => [s.id, s] as const)));
export const standard: readonly string[] = quick;
const found = ({ hand, not }: Pick<Slot, "hand" | "not">, style: State["style"], game: State["game"]): boolean => {
  const from = cityOf(style).gunsFound;
  return (
    from !== null &&
    gameOf(game).findsGuns &&
    hand !== undefined &&
    isGun(hand) &&
    !not?.includes(from as State["style"])
  );
};
export const known = (
  s: Pick<Slot, "not" | "set" | "hand">,
  style: State["style"],
  game: State["game"] = "none",
): boolean =>
  (!among(s.not ?? [], style) || found(s, style, game)) &&
  !(cityOf(style).year !== null && s.set?.ride && "later" in rides[s.set.ride]);
export const standIn = (s: Slot, has: (s: Slot) => boolean): Slot | null => {
  if (has(s)) return s;
  const other = [...all.values()].find((o) => o.instead === s.id && has(o)),
    own = s.instead ? all.get(s.instead) : undefined;
  return other ?? (own ? standIn(own, has) : null);
};
export function armOf(id: "empty", style: State["style"], game?: State["game"], age?: Age): "empty";
export function armOf(id: ArmId, style: State["style"], game?: State["game"], age?: Age): ArmId;
export function armOf(id: Hand, style: State["style"], game?: State["game"], age?: Age): Hand;
export function armOf(
  id: ArmId | "empty",
  style: State["style"],
  game: State["game"] = "none",
  age: Age = "adult",
): ArmId | "empty" {
  if (id === "empty") return "empty";
  if (isYoung(age)) return "sling";
  const has = (o: Slot): boolean => known(o, style, game),
    hand = [id, isGun(id) ? "pistol" : "bat"]
      .map((one) => all.get(one))
      .map((s) => s && standIn(s, has)?.hand)
      .find((h) => h !== undefined);
  return hand && isArm(hand) ? hand : id;
}
export const remembered = (last: Slot | null, shows: (s: Slot) => boolean): Slot | null =>
  last ? standIn(last, shows) : null;

export const quicks = (saved: unknown): string[] => {
  const own = z.array(z.string()).safeParse(saved).data ?? [];
  return standard.map((id, n) => (all.has(own[n]) ? own[n] : id));
};
export const assigned = (now: readonly string[], n: number, id: string): string[] => {
  const had = now.indexOf(id);
  return now.map((old, k) => (k === n ? id : k === had ? now[n] : old));
};

type Now = Pick<State, "ride" | "game" | "camera" | "style">;
type Shown = { [K in keyof Now]: Now[K] | null } & { fly: State["fly"] | null };
export const isOn = (s: Slot, now: Shown, hand: Hand): boolean =>
  s.hand !== undefined
    ? s.hand === hand
    : s.set !== undefined && Object.entries(s.set).every(([k, v]) => now[k as keyof Shown] === v);
export const inUse = (now: Now, hand: Hand): Slot | null =>
  (hand !== "empty" ? all.get(hand) : now.ride !== "walk" ? all.get(now.ride) : null) ?? null;

const FAR = 0.3;
export const aimed = ([x, y]: readonly [number, number], slots: number): number | null =>
  Math.hypot(x, y) < FAR ? null : (Math.round((Math.atan2(x, y) / (2 * Math.PI)) * slots) + slots) % slots;

export interface Press {
  since: number | null;
  open: boolean;
}
const TAP = 0.18;
export const pressed = ({ since, open }: Press, down: boolean, t: number): [Press, "tap" | "open" | "take" | null] => {
  if (!down) return [{ since: null, open: false }, open ? "take" : since === null || since === Infinity ? null : "tap"];
  if (since === null) return [{ since: t, open: false }, null];
  return !open && t - since >= TAP ? [{ since, open: true }, "open"] : [{ since, open }, null];
};
const BRIEF = 0.45;
export const slow = (since: number | null, t: number, at: number | null): boolean =>
  at === null && since !== null && t - since < BRIEF;
