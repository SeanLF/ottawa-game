import { z } from "zod";
import raw from "./guns.json" with { type: "json" };

const amount = z.number().positive(),
  spot = z.tuple([z.number(), z.number(), z.number()]);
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
  single: z.strictObject({ hand: spot, bend: z.number(), turn: z.number(), out: z.number().min(0) }).optional(),
  through: amount.int().default(1),
  wild: z
    .strictObject({ pellets: amount.int().optional(), wide: amount.optional(), through: amount.int().optional() })
    .optional(),
  soft: z.enum(["stone", "seeds", "air"]).optional(),
  endless: z.boolean().default(false),
  rides: z.boolean().default(false),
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
export const slid = (slides: { from: number; to: number; far: number } | null | undefined, since: number): number => {
  if (!slides || since <= slides.from || since >= slides.to) return 0;
  return slides.far * Math.sin((Math.PI * (since - slides.from)) / (slides.to - slides.from));
};
const soft = (u: number): number => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};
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
export const rolled = ({ turns, drum }: Piece, since: number): number => {
  if (!turns || !drum) return 0;
  const u = Math.max(0, Math.min(1, ((since - turns.from) / (turns.to - turns.from)) * 1.6));
  return (u * u * (3 - 2 * u) * Math.PI) / 3;
};
