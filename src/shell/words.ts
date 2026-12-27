/**
 * The page speaks English or French. English is the source everywhere in the code; French is looked up at the one place where text reaches the page (src/jsx).
 * Written here instead of taking i18next, which wants a call around each of some 900 texts: this way nobody has to think of it, and a text without a French line shows in English.
 */
export const TONGUES = ["en", "fr"] as const;
export type Tongue = (typeof TONGUES)[number];
export type Book = Readonly<Record<string, string>>;
const GAP = /\{(\d)\}/g,
  MOST = 4000,
  plain = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Looks a text up as it is, then as a sentence with gaps: "Level {0}" also finds "Level 4", and what stands in the gap is looked up too. */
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
    const next = to === "fr" ? reader((await import("./fr.json")).default, misses) : null;
    if (asked !== to || tongue === to) return;
    tongue = to;
    read = next;
    if (typeof document !== "undefined") document.documentElement.lang = to;
    for (const f of all) f();
  },
};
/** A formatter for numbers, sums or dates in the language of the page. */
export const local = <T>(make: (locale: string) => T): (() => T) => {
  const made = new Map<Tongue, T>();
  return () => {
    const had = made.get(tongue) ?? make(`${tongue}-CA`);
    made.set(tongue, had);
    return had;
  };
};
