import { post } from "../chrome/toasts.ts";
import { onHappen } from "../core/happens.ts";
import { newId } from "../core/id.ts";
import { past } from "../core/past";
import {
  balance,
  type Book,
  closed,
  fined,
  folded,
  goodsOf,
  joined,
  type Line,
  may,
  money,
  opened,
  paid,
  saysFined,
  saysPaid,
} from "./rules.ts";

const KEY = "purse",
  NEWS = { symbol: "dollarsign", rings: true },
  ears = new Set<() => void>(),
  saved = (): Book => opened(localStorage.getItem(KEY));
let book = saved(),
  view = { money: balance(book), goods: goodsOf(book) };
const tell = (next: Book): void => {
  book = next;
  view = { money: balance(book), goods: goodsOf(book) };
  ears.forEach((f) => {
    f();
  });
};
const write = (line: Line): void => {
  tell(folded(joined([...book, { id: newId(), at: Date.now(), ...line }], book)));
  localStorage.setItem(KEY, closed(book));
};
/** What another window wrote meanwhile counts as well. */
const fresh = (): Book => (book = joined(book, saved()));
/** His money and what he bought. */
export const purse = {
  /** The tile of every note about money. */
  news: NEWS,
  get: () => view,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  /** Buys, sells or uses up; says whether that was possible. */
  trade: (line: Line, floor = 0): boolean => {
    if (may(fresh(), line, floor)) {
      write(line);
      return true;
    }
    tell(book);
    return false;
  },
  /** A fine that nobody says a word about. */
  fined: (sum: number): void => {
    const line = fined(balance(fresh()), sum);
    if (line.sum) write(line);
  },
};
onHappen((e) => {
  const has = balance(fresh()),
    got = paid(e);
  if (e.what === "flashed") {
    purse.fined(e.much);
    post({
      title: "Red light camera",
      line: `${money(e.much, false)}. They have a nice picture of you.`,
      ...NEWS,
      symbol: "camera.fill",
    });
  }
  if (e.what === "ticketed") purse.fined(e.much);
  if (e.what === "fined") {
    purse.fined(e.much);
    post({ ...saysFined(has, e.much, past()), ...NEWS });
  }
  if (got) {
    write(got);
    post({ ...saysPaid(has, got, past()), ...NEWS });
  }
});
