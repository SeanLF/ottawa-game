import { z } from "zod";
import raw from "./swim.json" with { type: "json" };

const rules = z
  .strictObject({
    depth: z.number().positive(),
    pace: z.number().positive(),
    hurry: z.number().positive(),
    sink: z.number().positive(),
  })
  .parse(raw);
export const depthOf = (size: number): number => -rules.depth * size;
export const swimPace = (hurry: boolean): number => (hurry ? rules.hurry : rules.pace);
export const sinkRate = (down: number, lift: number): number => Math.max(down * (10 + lift * 0.5), rules.sink);
export const mayEnter = (onFoot: boolean, blocked: boolean): boolean => onFoot || !blocked;
export const mayLeave = (onFoot: boolean, walkable: boolean): boolean => !onFoot || walkable;
