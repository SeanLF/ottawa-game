import { post } from "../chrome/toasts.ts";
import { onHappen } from "../happens.ts";
import { balance, type Book, closed, type Entry, fined, folded, joined, opened, paid, saysFined, saysPaid } from "./rules.ts";

const KEY = "purse", SYMBOL = "dollarsign.circle.fill", ears = new Set<() => void>(), saved = (): Book => opened(localStorage.getItem(KEY));
let book = saved();
/** Writes one entry, together with what another window wrote meanwhile. */
const write = ({ sum, says }: Pick<Entry, "sum" | "says">): void => {
  book = folded(joined([...book, { id: crypto.randomUUID(), at: Date.now(), sum, says }], saved()));
  localStorage.setItem(KEY, closed(book));
  ears.forEach((f) => { f(); });
};
/** His money. */
export const purse = {
  get: (): number => balance(book),
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  /** A fine that nobody says a word about. */
  fined: (sum: number): void => { const line = fined(balance(book), sum); if (line.sum) write(line); },
};
onHappen((e) => {
  const has = purse.get(), got = paid(e);
  if (e.what === "fined") { purse.fined(e.much); post({ ...saysFined(has, e.much), symbol: SYMBOL }); }
  if (got) { write(got); post({ ...saysPaid(has, got), symbol: SYMBOL }); }
});
