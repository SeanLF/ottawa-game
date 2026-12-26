import { z } from "zod";
import raw from "./law.json" with { type: "json" };

const amount = z.number().positive(), deed = z.strictObject({ leaves: amount.int(), says: z.string(), fine: z.number().int().nonnegative(), charge: z.string(), /** The same in French: the receipt has both languages. */ accuse: z.string(), /** What the insurance pays: every time, only the first time, or never. */ covered: z.enum(["all", "once"]).optional() });
/** What gives a leaf, how fast the leaves fall, how many Mounties come and how fast they are. */
export const { numbers: rules, tackle, drones, comes, gives, again, insurance } = z.strictObject({
  /** Each time after the first costs this much more of the fine. */
  again: z.number().nonnegative(),
  insurance: z.strictObject({ pays: z.tuple([z.string(), z.string()]), refuses: z.array(z.string().max(52)).min(1) }),
  tackle: z.strictObject({ from: amount, flies: amount, lasts: amount, opens: amount, arms: amount, grasp: amount, least: amount, clears: amount, down: amount, rises: amount, again: amount, next: amount }),
  numbers: z.strictObject({ most: amount.int(), falls: amount, tells: amount, far: amount, close: amount, touch: amount, brisk: amount, bumps: amount.int(), within: amount, passes: amount, crowd: amount.int(), swift: amount, eyes: amount, walks: amount, jogs: amount, strolls: amount, runs: amount, holds: amount, grips: amount, escapes: amount, arrives: amount, trots: amount, gallops: amount, leans: amount }),
  /** The police in the air: from which height he brings them and after how many seconds, how many for each leaf, how far away they start, how fast they are and how much faster with each leaf, how hard they turn, how near they stay, how far they see, when they are too far behind, after how many seconds out of sight they give up, from how many leaves and how near they shoot, how much the wind spoils it, seconds until the next one and after a loss, how long a broken one lies there, and how far they stay from the War Memorial. */
  drones: z.strictObject({ over: amount, after: amount, comes: z.array(amount.int()).length(5), from: amount, pace: amount, more: amount, turns: amount, near: amount, far: amount, eyes: amount, loses: amount, gives: amount, armed: amount.int(), range: amount, sways: amount.max(1), next: amount, again: amount, lies: amount, shy: amount }),
  comes: z.array(z.strictObject({ foot: z.number().int().nonnegative(), horse: z.number().int().nonnegative() })).min(1),
  gives: z.strictObject({ ride: deed, jet: deed, fighter: deed, wrecked: deed, bump: deed, crowd: deed, horse: deed, weapon: deed, bang: deed, shot: deed, blow: deed, /** It comes down in pieces: a line on the bill, and no leaf. */ drone: deed, mountie: deed, memorial: deed, ran: deed, knocked: deed, killed: deed, /** Each vehicle once, with a price of its own: see `costOf` in src/harm/harm.ts. */ vehicle: deed, window: deed, mailbox: deed, speed: deed, impaired: deed, sign: deed, lamp: deed, signal: deed, fence: deed, thing: deed, noise: deed, /** On top of the theft: it was the police that he took it from. */ cruiser: deed, ambulance: deed, firetruck: deed }),
}).parse(raw);
