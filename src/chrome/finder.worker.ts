import { finder, type Found, type From, type Row } from "./finder.ts";
import known from "./known.json";

export interface Ask extends From { text: string }
export interface Answer { text: string; groups: Found[][]; failed: boolean }
interface Mark { name: string; mx: number; my: number; r: number }
const HILL = /^(Centre|East|West) Block$|^Peace Tower$/;
const get = async <T>(path: string): Promise<T> => { const r = await fetch(path); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.json() as Promise<T>; };
const load = async () => {
  const [names, marks] = await Promise.all([get<Row[]>("/models/finds-names-1.json"), get<Mark[]>("/models/index.json")]), largest = new Map<string, Mark>();
  for (const m of marks) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
  return finder([...known.map(({ name, also, at: [x, y] }): Row => [name, also, "landmark", x, y, 4]), ...[...largest.values()].map(({ name, mx, my }): Row => [name, HILL.test(name) ? "Parliament Hill" : "", "landmark", mx, my, 3]), ...names]);
};
let ready: ReturnType<typeof load> | null = null;
self.addEventListener("message", async ({ data: { text, ...from } }: MessageEvent<Ask>) => {
  const answer: Answer = await (ready ??= load()).then((f) => ({ text, groups: f.search(text, from), failed: false }), (e) => { ready = null; console.warn("no names to search", String(e)); return { text, groups: [], failed: true }; });
  postMessage(answer);
});
