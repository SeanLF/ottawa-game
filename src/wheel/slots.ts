import { among, cityOf } from "../cities/city.ts";
import type { Age } from "../you/ages.ts";
import { isYoung } from "../you/young.ts";
import { z } from "zod";
import { register } from "../games/register.ts";
import flyers from "../fly/flyers.json" with { type: "json" };
import { GUNS, isGun } from "../games/zombies/guns.ts";
import { MOVES } from "../emotes/rows.ts";
import { type ArmId, BLADES, isArm } from "../melee/blades.ts";
import rides from "../player/rides.json" with { type: "json" };
import { gameOf, shape, type State } from "../core/state.ts";
import table from "./wheel.json" with { type: "json" };

const HANDS = ["empty", ...GUNS, ...BLADES] as const;
export type Hand = (typeof HANDS)[number];
const slot = z
  .strictObject({
    id: z.string().min(1),
    /** One line in the menu. */ about: z.string().min(1).max(90),
    /** What the menu says in a city that has its own word for it. */ called: z
      .partialRecord(shape.shape.style.unwrap(), z.string().min(1))
      .optional(),
    told: z.partialRecord(shape.shape.style.unwrap(), z.string().min(1).max(90)).optional(),
    /** The cities that do not have it. */ not: z.array(shape.shape.style.unwrap()).optional(),
    /** The slot whose place and number it takes where that one does not exist. */ instead: z.string().optional(),
    says: z.string().min(1).optional(),
    symbol: z.string().min(1),
    hand: z.enum(HANDS).optional(),
    /** Something he does with his hands or his whole body. */ move: z.enum(MOVES).optional(),
    run: z.string().optional(),
    /** He has it only after he took one of these makes, and gets that one again. */ found: z
      .array(z.string().min(1))
      .min(1)
      .optional(),
    /** Where one of them is to be had, for as long as he has none. */ where: z.string().min(1).max(90).optional(),
    /** One that always stands there. */ at: z.tuple([z.number(), z.number()]).optional(),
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
  pages: z.array(z.strictObject({ says: z.string().min(1), slots: z.array(slot).min(2).max(20) })).min(1),
  quick: z.array(z.string()).length(8),
});
export type Slot = z.infer<typeof slot> & {
  says: string /** One of several of a sort that he has. */;
  own?: { model: string; paint: string };
};
const names: Record<string, string> = {
  ...Object.fromEntries(Object.entries(rides).map(([id, { label }]) => [id, label])),
  ...Object.fromEntries(Object.entries(flyers).map(([id, { label }]) => [id, label])),
  ...Object.fromEntries(Object.entries(register).map(([id, { says }]) => [id, says])),
};
const { pages: raw, quick } = wheel.parse(table);
export const pages = raw.map(({ says, slots }) => ({
  says,
  slots: slots.map((s): Slot => ({ ...s, says: s.says ?? names[s.id] ?? s.id })),
}));
export const all = new Map(pages.flatMap(({ slots }) => slots.map((s) => [s.id, s] as const)));
export const standard: readonly string[] = quick;
/** Solarpunk has no guns, but while the zombies are loose somebody has found those of today. */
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
/** Does a city have this? What nobody had built in the 1890s stands in the table of the rides. */
export const known = (
  s: Pick<Slot, "not" | "set" | "hand">,
  style: State["style"],
  game: State["game"] = "none",
): boolean =>
  (!among(s.not ?? [], style) || found(s, style, game)) &&
  !(cityOf(style).year !== null && s.set?.ride && "later" in rides[s.set.ride]);
/** The slot itself where he can have it, else the one that stands in for it there, else what it stands in for itself. */
export const standIn = (s: Slot, has: (s: Slot) => boolean): Slot | null => {
  if (has(s)) return s;
  const other = [...all.values()].find((o) => o.instead === s.id && has(o)),
    own = s.instead ? all.get(s.instead) : undefined;
  return other ?? (own ? standIn(own, has) : null);
};
/** The weapon of this city that comes nearest to one from anywhere; for a child it is the slingshot everywhere. What nothing stands in for becomes the first of its sort there. */
export const armOf = (id: ArmId, style: State["style"], game: State["game"] = "none", age: Age = "adult"): ArmId => {
  if (isYoung(age)) return "sling";
  const has = (o: Slot): boolean => known(o, style, game),
    hand = [id, isGun(id) ? "pistol" : "bat"]
      .map((one) => all.get(one))
      .map((s) => s && standIn(s, has)?.hand)
      .find((h) => h !== undefined);
  return hand && isArm(hand) ? hand : id;
};

/** Eight numbers of his own; one that names nothing any more falls back to the standard. */
export const quicks = (saved: unknown): string[] => {
  const own = z.array(z.string()).safeParse(saved).data ?? [];
  return standard.map((id, n) => (all.has(own[n]) ? own[n] : id));
};
/** The number he pressed now means this slot; the number that had it takes the old one over, so nothing is lost and nothing is there twice. */
export const assigned = (now: readonly string[], n: number, id: string): string[] => {
  const had = now.indexOf(id);
  return now.map((old, k) => (k === n ? id : k === had ? now[n] : old));
};

type Now = Pick<State, "ride" | "game" | "camera" | "style">;
/** What is on now; on the ground he flies on nothing, and in the air he does not walk. */
type Shown = { [K in keyof Now]: Now[K] | null } & { fly: State["fly"] | null };
export const isOn = (s: Slot, now: Shown, hand: Hand): boolean =>
  s.hand !== undefined
    ? s.hand === hand
    : s.set !== undefined && Object.entries(s.set).every(([k, v]) => now[k as keyof Shown] === v);
/** What a tap puts away: the thing in his hand, else his ride. */
export const inUse = (now: Now, hand: Hand): Slot | null =>
  (hand !== "empty" ? all.get(hand) : now.ride !== "walk" ? all.get(now.ride) : null) ?? null;

/** As in Steer: half a push is too much to ask of a thumb, less than this is noise. */
const FAR = 0.3;
/** The slot a push points at, the first one at the top and on clockwise, or null while the push is small. */
export const aimed = ([x, y]: readonly [number, number], slots: number): number | null =>
  Math.hypot(x, y) < FAR ? null : (Math.round((Math.atan2(x, y) / (2 * Math.PI)) * slots) + slots) % slots;

export interface Press {
  since: number | null;
  open: boolean;
}
const TAP = 0.18;
/** One button, two meanings: let go at once is a tap, held on opens the wheel, and letting go then takes what it points at. Pressed since Infinity is a press that has done its work. */
export const pressed = ({ since, open }: Press, down: boolean, t: number): [Press, "tap" | "open" | "take" | null] => {
  if (!down) return [{ since: null, open: false }, open ? "take" : since === null || since === Infinity ? null : "tap"];
  if (since === null) return [{ since: t, open: false }, null];
  return !open && t - since >= TAP ? [{ since, open: true }, "open"] : [{ since, open }, null];
};
/** Let go again so soon, with nothing pointed at, it was only a slow tap. */
const BRIEF = 0.45;
export const slow = (since: number | null, t: number, at: number | null): boolean =>
  at === null && since !== null && t - since < BRIEF;
