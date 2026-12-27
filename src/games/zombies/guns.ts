import { z } from "zod";
import raw from "./guns.json" with { type: "json" };

const amount = z.number().positive(),
  spot = z.tuple([z.number(), z.number(), z.number()]);
/** One weapon: what it does, how it feels, and where its parts lie in metres from the grip. `wide` is the cone of its pellets in degrees, `blow` what one of them does (1 is the pistol), `breaks` what a whole shot does to things in the street, in the kilojoules of src/crash/things.json, `slides` the part that goes back after a shot, in seconds and metres, `turns` the one that swings on its pin, in degrees, and `drum` how high the middle of the drum lies. With `one` it is loaded round by round, each taking `reloads`; without `shells` it throws nothing out. `soft` is no gun at all: nobody is hurt by it, nothing bangs, and nobody runs. `draws` is the pouch of a slingshot: how far it is drawn, how high above the grip, and when after a shot it is all the way ahead, back in his fingers, and drawn again. */
const row = z.strictObject({
  says: z.string().min(1),
  holds: z.enum(["short", "long"]),
  sound: z.string().min(1),
  rounds: amount.int(),
  every: amount,
  reloads: amount,
  auto: z.boolean(),
  pellets: amount.int(),
  wide: z.number().min(0),
  blow: amount,
  breaks: z.number().min(0),
  helps: amount,
  reaches: amount,
  kick: amount,
  zoom: amount.max(1),
  scope: z.boolean(),
  flash: amount,
  hip: spot,
  sight: spot,
  muzzle: spot,
  port: spot,
  slides: z.strictObject({ from: z.number().min(0), to: amount, far: amount }).nullable(),
  turns: z
    .strictObject({ from: z.number().min(0), to: amount, far: amount, pin: z.tuple([z.number(), z.number()]) })
    .optional(),
  drum: amount.optional(),
  one: z.boolean().default(false),
  shells: z.boolean().default(true),
  /** Before his own eyes one hand has it, turned round the grip by `hand`; his forearm is let down at the wrist by `bend` and in by `turn`, all in radians; and he holds it so many metres further out when he aims. */
  single: z.strictObject({ hand: spot, bend: z.number(), turn: z.number(), out: z.number().min(0) }).optional(),
  /** How many bodies one bullet goes into, at half its blow each time. */ through: amount.int().default(1),
  /** What is different in a game against a horde, where it need not be true to life. */ wild: z
    .strictObject({ pellets: amount.int().optional(), wide: amount.optional(), through: amount.int().optional() })
    .optional(),
  soft: z.enum(["stone", "seeds", "air"]).optional(),
  /** Nothing in it is counted, and nobody loads it. */ endless: z.boolean().default(false),
  /** One hand is enough for it on a ride. */ rides: z.boolean().default(false),
  draws: z.strictObject({ far: amount, high: amount, snap: amount, takes: amount, until: amount }).optional(),
});
export type Piece = z.infer<typeof row>;
export const guns = z
  .strictObject({
    pistol: row,
    sawn: row,
    shotgun: row,
    fast: row,
    rifle: row,
    revolver: row,
    lever: row,
    sling: row,
    seeder: row,
    edge: row,
    pulse: row,
    fingergun: row,
  })
  .parse(raw);
export type GunId = keyof typeof guns;
export const GUNS = Object.keys(guns) as GunId[];
export const isGun = (id: string): id is GunId => id in guns;
/** How far back the moving part stands, so many seconds after a shot. */
export const slid = (slides: { from: number; to: number; far: number } | null | undefined, since: number): number => {
  if (!slides || since <= slides.from || since >= slides.to) return 0;
  return slides.far * Math.sin((Math.PI * (since - slides.from)) / (slides.to - slides.from));
};
const soft = (u: number): number => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};
/** How far ahead of where they are drawn the pouch and his fingers are, so many seconds after the shot. */
export const sprung = (
  { far, snap, takes, until }: NonNullable<Piece["draws"]>,
  since: number,
): { pouch: number; hand: number } => {
  if (since < 0 || since >= until) return { pouch: 0, hand: 0 };
  const back = far * (1 - soft((since - takes) / (until - takes)));
  return since < takes
    ? { pouch: far * Math.min(1, since / snap), hand: far * soft((since - snap) / (takes - snap)) }
    : { pouch: back, hand: back };
};
/** How far the drum has turned to its next round, in radians. It has six, so after each it looks as before. */
export const rolled = ({ turns, drum }: Piece, since: number): number => {
  if (!turns || !drum) return 0;
  const u = Math.max(0, Math.min(1, ((since - turns.from) / (turns.to - turns.from)) * 1.6));
  return (u * u * (3 - 2 * u) * Math.PI) / 3;
};
