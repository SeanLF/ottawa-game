import type { Control } from "../../base/contracts/controls.ts";
import { keyName } from "../../base/controls/bindings.ts";
import raw from "./keycaps.json" with { type: "json" };

interface Told {
  word: readonly string[];
  says: readonly string[];
}
export interface KeyCap {
  code: string;
  cap: string;
  told: Told | null;
}
export interface Place {
  wide: number;
  keys: readonly KeyCap[];
}
const words: Readonly<Record<string, string>> = raw.words,
  typed: Readonly<Record<string, string>> = raw.typed,
  caps: Readonly<Record<string, string>> = raw.caps,
  ARROWS: Readonly<Record<string, string>> = {
    ArrowLeft: "←",
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowRight: "→",
    Escape: "Esc",
    ShiftLeft: "Shift",
    ShiftRight: "Shift",
  };
export const codeOf = (key: string): string => typed[key] ?? keyName(key);
const wordOf = (action: string, key: string): string => {
  const [, way] = key.length > 1 ? key.split(":") : [];
  return words[way ? `${action}:${way}` : action] ?? "";
};
const capOf = (code: string): string => caps[code] ?? ARROWS[code] ?? code.replace(/^(Key|Digit)/, "");
export const boardOf = (walking: readonly Control[], map: readonly Control[]): Place[][] => {
  const told = new Map<string, { words: string[]; says: string[] }>();
  const put = (c: Control, before: string): void => {
    for (const key of c.keyboard) {
      if (key === "?") continue;
      const code = codeOf(key),
        had = told.get(code) ?? { words: [], says: [] },
        word = wordOf(c.action, key),
        says = before ? `${before}${c.says[0].toLowerCase()}${c.says.slice(1)}` : c.says;
      told.set(code, {
        words: word && !had.words.includes(word) ? [...had.words, word] : had.words,
        says: had.says.includes(says) ? had.says : [...had.says, says],
      });
    }
  };
  for (const c of walking) put(c, "");
  for (const c of map) put(c, "Map: ");
  return raw.rows.map((row) =>
    row.map(([codes, wide]) => ({
      wide: Number(wide),
      keys: String(codes)
        .split(" ")
        .map((code) => {
          const one = told.get(code);
          return { code, cap: capOf(code), told: one ? { word: one.words, says: one.says } : null };
        }),
    })),
  );
};
