import { z } from "zod";
import raw from "./guide.json" with { type: "json" };

export const counted = ["turned", "walked", "trips", "climbed", "swaps", "changes", "finds"] as const;
export type Counts = Record<(typeof counted)[number], number>;
const devices = z.enum(["mouse", "touch", "pad"]), line = z.string().min(1);
export type Who = z.infer<typeof devices>;
const plan = z.strictObject({
  steps: z.array(z.strictObject({ id: z.string().min(1), count: z.enum(counted), enough: z.number().positive(), says: z.partialRecord(devices, line) })),
  open: z.partialRecord(devices, line),
  shut: z.partialRecord(devices, line),
  end: z.record(devices, line),
});
export const { steps, open, shut, end } = plan.parse(raw);
export const none = (): Counts => ({ turned: 0, walked: 0, trips: 0, climbed: 0, swaps: 0, changes: 0, finds: 0 });
export const learn = (known: readonly string[], counts: Counts): readonly string[] => {
  const fresh = steps.filter((s) => !known.includes(s.id) && counts[s.count] >= s.enough).map((s) => s.id);
  return fresh.length ? [...known, ...fresh] : known;
};
export const stand = (known: readonly string[], who: Who) => {
  const mine = steps.filter((s) => s.says[who]);
  return { at: mine.find((s) => !known.includes(s.id))?.id ?? null, dots: mine.map((s) => known.includes(s.id) ? "1" : "0").join("") };
};
export type Part = { kind: "text" | "action"; name: string };
export const partsOf = (says: string): Part[] => says.split(/(\{\w+\})/).filter(Boolean).map((p) => p.startsWith("{") ? { kind: "action", name: p.slice(1, -1) } : { kind: "text", name: p });

const AGAIN = 60_000;
export interface Told { last: string; when: Readonly<Record<string, number>> }
export const tell = (told: Told, device: string, now: number, typing: boolean): [Told, boolean] => {
  if (device === told.last) return [told, false];
  const speak = !typing && now - (told.when[device] ?? -Infinity) >= AGAIN;
  return [{ last: device, when: speak ? { ...told.when, [device]: now } : told.when }, speak];
};
