import { PUBLIC } from "../core/ways.ts";

const FIRST = 5000,
  LAST = 600e3;
let here = 0,
  line: WebSocket | null = null,
  wait = FIRST,
  timer = 0;
const ears = new Set<() => void>(),
  released = new Set<() => void>();
const says = (n: number): void => {
  if (n !== here) {
    here = n;
    ears.forEach((f) => {
      f();
    });
  }
};
/** Only a page that somebody looks at counts. It sends nothing, and hears one number, and when a new version is out. */
const joins = (): void => {
  clearTimeout(timer);
  if (document.hidden || line) return;
  const own = (line = new WebSocket(`${location.origin.replace(/^http/, "ws")}/here`));
  own.onmessage = ({ data }) => {
    wait = FIRST;
    if (data === "new")
      released.forEach((f) => {
        f();
      });
    else says(Number(data) || 0);
  };
  own.onclose = () => {
    if (line !== own) return;
    line = null;
    says(0);
    if (!document.hidden) {
      timer = window.setTimeout(joins, wait);
      wait = Math.min(LAST, wait * 2);
    }
  };
};
const leaves = (): void => {
  clearTimeout(timer);
  const own = line;
  line = null;
  own?.close(1000);
  says(0);
};
if (PUBLIC && typeof document !== "undefined") {
  joins();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leaves();
    else joins();
  });
}
/** How many people have the game open now, with him. 0 when nobody knows. */
export const crowd = {
  get: (): number => here,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
};
/** Calls when the server says that a new version is out. */
export const onRelease = (f: () => void): void => {
  released.add(f);
};
