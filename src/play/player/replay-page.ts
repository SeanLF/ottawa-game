import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { dispatch, fixPage, time } from "../../base/replay/fixed-page.ts";
import { fixTimers } from "../../base/replay/timers.ts";

const city = path.join(
  process.env.OTTAWA_WORKSHOP ?? path.join(homedir(), "Developer/ottawa-workshop"),
  "grow/cache/city",
);
export const DATA = ["stairs", "under", "bridges", "through", "walks"].map((name) => path.join(city, `${name}.json`));
export const here = DATA.every((file) => existsSync(file));
export const cityData = <T>(name: string): T => JSON.parse(readFileSync(path.join(city, `${name}.json`), "utf8"));

interface Pad {
  id: string;
  axes: number[];
  buttons: { value: number }[];
}
export const pad: Pad & { on: boolean } = {
  on: false,
  id: "DualSense Wireless Controller",
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 18 }, () => ({ value: 0 })),
};

class Keyed {
  code = "";
  key = "";
  repeat = false;
  metaKey = false;
  ctrlKey = false;
  altKey = false;
  timeStamp = 0;
  preventDefault(): void {}
}
export const key = (type: "keydown" | "keyup", code: string): void => {
  dispatch(type, Object.assign(new Keyed(), { code, key: code, timeStamp: time.ms }));
};
export const blur = (): void => dispatch("blur", {});

const canvas = () => ({
  width: 1,
  height: 1,
  style: {},
  getContext: () => null,
  addEventListener: () => {},
  after: () => {},
});

export const page = (seed: number): void => {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { getGamepads: () => (pad.on ? [pad] : []) },
  });
  fixTimers();
  fixPage({
    seed,
    start: Date.UTC(2026, 5, 16, 12),
    shams: {},
    read: (url) => {
      throw new Error(`the player asked for ${url}`);
    },
    globals: {
      KeyboardEvent: Keyed,
      document: { getElementById: () => ({}), createElement: canvas, addEventListener: () => {} },
    },
  });
};
