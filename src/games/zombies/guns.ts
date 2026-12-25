import { z } from "zod";
import raw from "./guns.json" with { type: "json" };

const amount = z.number().positive(), spot = z.tuple([z.number(), z.number(), z.number()]);
/** One weapon: what it does, how it feels, and where its parts lie in metres from the grip. `wide` is the cone of its pellets in degrees, `blow` what one of them does (1 is the pistol), `slides` the part that goes back after a shot, in seconds and metres, `turns` the one that swings on its pin, in degrees, and `drum` how high the middle of the drum lies. With `one` it is loaded round by round, each taking `reloads`; without `shells` it throws nothing out. */
const row = z.strictObject({
  says: z.string().min(1), holds: z.enum(["short", "long"]), sound: z.string().min(1), rounds: amount.int(), every: amount, reloads: amount, auto: z.boolean(), pellets: amount.int(), wide: z.number().min(0), blow: amount, helps: amount, reaches: amount,
  kick: amount, zoom: amount.max(1), scope: z.boolean(), flash: amount, hip: spot, sight: spot, muzzle: spot, port: spot, slides: z.strictObject({ from: z.number().min(0), to: amount, far: amount }).nullable(),
  turns: z.strictObject({ from: z.number().min(0), to: amount, far: amount, pin: z.tuple([z.number(), z.number()]) }).optional(), drum: amount.optional(), one: z.boolean().default(false), shells: z.boolean().default(true),
});
export type Piece = z.infer<typeof row>;
export const guns = z.strictObject({ pistol: row, sawn: row, shotgun: row, fast: row, rifle: row, revolver: row, lever: row }).parse(raw);
export type GunId = keyof typeof guns;
export const GUNS = Object.keys(guns) as GunId[];
export const isGun = (id: string): id is GunId => id in guns;
/** How far back the moving part stands, so many seconds after a shot. */
export const slid = (slides: { from: number; to: number; far: number } | null | undefined, since: number): number => { if (!slides || since <= slides.from || since >= slides.to) return 0; return slides.far * Math.sin(Math.PI * (since - slides.from) / (slides.to - slides.from)); };
/** How far the drum has turned to its next round, in radians. It has six, so after each it looks as before. */
export const rolled = ({ turns, drum }: Piece, since: number): number => { if (!turns || !drum) return 0; const u = Math.max(0, Math.min(1, (since - turns.from) / (turns.to - turns.from) * 1.6)); return u * u * (3 - 2 * u) * Math.PI / 3; };
