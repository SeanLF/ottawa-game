import { onHappen } from "../../base/core/game-events.ts";
import { newId } from "../../base/core/id.ts";
import { past } from "../../base/core/old-city-check.ts";
import { post } from "../../base/core/toast-queue.ts";
import {
  type Book,
  balance,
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
const fresh = (): Book => (book = joined(book, saved()));
export const purse = {
  news: NEWS,
  get: () => view,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  trade: (line: Line, floor = 0): boolean => {
    if (may(fresh(), line, floor)) {
      write(line);
      return true;
    }
    tell(book);
    return false;
  },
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
