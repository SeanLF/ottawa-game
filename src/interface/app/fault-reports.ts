import type { Asked, City } from "./city-change-records.ts";

type Fault = Extract<Asked, { kind: "fault" }>;
const MOST = 20,
  FRAMES = 4,
  LONG = 300,
  FRAME = /https?:\/\/[^/\s]+\/([^\s)]+:\d+:\d+)/g;
const key = (text: string): string => {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193);
  return `f-${(h >>> 0).toString(36)}`;
};
export const faultOf = (thrown: unknown, place = ""): Fault => {
  const says =
    (thrown instanceof Error ? `${thrown.name}: ${thrown.message}` : String(thrown)).trim().slice(0, LONG) ||
    "an error without words";
  const frames = [...(thrown instanceof Error ? (thrown.stack ?? "") : "").matchAll(FRAME)]
    .slice(0, FRAMES)
    .map(([, at]) => at.replace(/\?[^:]*/, ""));
  const at = (frames.join(" ") || place).slice(0, LONG);
  return { kind: "fault", id: key(`${says} ${frames[0] ?? place}`), value: { says, at } };
};
export const reporter = (send: (f: Fault) => unknown, known: () => City) => {
  const said = new Set<string>();
  return (thrown: unknown, place?: string): void => {
    const f = faultOf(thrown, place);
    if (said.has(f.id) || said.size >= MOST) return;
    said.add(f.id);
    if (!Object.hasOwn(known().fault, f.id)) send(f);
  };
};
