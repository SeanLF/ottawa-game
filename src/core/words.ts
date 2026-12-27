import type { Tongue } from "../contracts/ease.ts";

export type Book = Readonly<Record<string, string>>;
const GAP = /\{(\d)\}/g,
  MOST = 4000,
  plain = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const reader = (book: Book, misses?: Set<string>): ((text: string) => string) => {
  const gaps = Object.entries(book)
      .filter(([en]) => /\{\d\}/.test(en))
      .sort(([a], [b]) => b.length - a.length)
      .map(([en, to]) => ({
        to,
        shape: new RegExp(`^${plain(en).replace(/\\\{\d\\\}/g, "(.+?)")}$`, "s"),
        order: [...en.matchAll(GAP)].map((m) => Number(m[1])),
      })),
    known = new Map<string, string>();
  const read = (text: string): string => {
    const core = text.trim();
    if (!core || !/\p{L}/u.test(core)) return text;
    if (Object.hasOwn(book, core)) return core === text ? book[core] : text.replace(core, () => book[core]);
    const was = known.get(text);
    if (was !== undefined) return was;
    let now = text;
    for (const { shape, to, order } of gaps) {
      const hit = shape.exec(core);
      if (!hit) continue;
      now = text.replace(core, () => to.replace(GAP, (_, n: string) => read(hit[order.indexOf(Number(n)) + 1])));
      break;
    }
    if (now === text) misses?.add(core);
    if (known.size > MOST) known.clear();
    known.set(text, now);
    return now;
  };
  return read;
};
let tongue: Tongue = "en",
  read: ((text: string) => string) | null = null,
  asked: Tongue = "en";
const all = new Set<() => void>();
const misses = new Set<string>();
let french: (() => Promise<Book>) | undefined;
export const frenchFrom = (load: () => Promise<Book>): void => {
  french = load;
};
export const say = (text: string): string => (read ? read(text) : text);
export const words = {
  get: (): Tongue => tongue,
  on: (f: () => void): (() => void) => {
    all.add(f);
    return () => {
      all.delete(f);
    };
  },
  speak: async (to: Tongue): Promise<void> => {
    asked = to;
    const next = to === "fr" && french ? reader(await french(), misses) : null;
    if (to === "fr" && !next) return;
    if (asked !== to || tongue === to) return;
    tongue = to;
    read = next;
    for (const f of all) f();
  },
};
export const local = <T>(make: (locale: string) => T): (() => T) => {
  const made = new Map<Tongue, T>();
  return () => {
    const had = made.get(tongue) ?? make(`${tongue}-CA`);
    made.set(tongue, had);
    return had;
  };
};
