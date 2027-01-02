import { z } from "zod";

export const way = z.strictObject({
  action: z.string().min(1).optional(),
  moves: z.enum(["side", "up", "down", "steer", "press", "hold", "tap", "click"]),
  says: z.string().min(1),
  slow: z.string().min(1).optional(),
});
export type Way = z.infer<typeof way>;

export interface Hint {
  id: string;
  title: string;
  way: Way | null;
  says: string;
  small: boolean;
  slow: boolean;
  yes: boolean;
  step: readonly [number, number] | null;
}
