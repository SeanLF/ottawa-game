import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";

export const time = { ms: 0 };
const pending = { loads: 0 };
const counted = async <T>(work: () => T | Promise<T>): Promise<T> => {
  pending.loads += 1;
  try {
    return await work();
  } finally {
    pending.loads -= 1;
  }
};
export const settle = async (turn: () => unknown): Promise<void> => {
  for (let quiet = 0; quiet < 8; quiet = pending.loads ? 0 : quiet + 1) {
    turn();
    await new Promise((go) => {
      setImmediate(go);
    });
  }
};
const clockFrom = (start: number) =>
  class extends Date {
    constructor(...to: unknown[]) {
      super(...((to.length ? to : [start + time.ms]) as [number]));
    }
    static override now(): number {
      return start + time.ms;
    }
  };
const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  };
};
const blot = (): unknown =>
  new Proxy(function () {}, {
    get: (kept, key) => (key === Symbol.toPrimitive ? () => 0 : (Reflect.get(kept, key) ?? blot())),
    apply: () => blot(),
    construct: () => blot() as object,
  });
const canvas = () => ({ width: 1, height: 1, style: {}, getContext: blot });
const source = (code: string) => ({ format: "module" as const, source: code, shortCircuit: true });
const listeners = new Map<string, ((event: unknown) => void)[]>();
export const dispatch = (type: string, event: unknown): void => {
  for (const hears of listeners.get(type) ?? []) hears(event);
};

interface Page {
  seed: number;
  start: number;
  shams: Record<string, string>;
  read: (url: string) => Buffer;
  globals?: object;
}
export const fixPage = ({ seed, start, shams, read, globals }: Page): void => {
  let s = seed;
  Math.random = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  performance.now = () => time.ms;
  Object.assign(globalThis, {
    Date: clockFrom(start),
    self: globalThis,
    location: new URL("http://city.test/"),
    sessionStorage: store(),
    localStorage: store(),
    document: { getElementById: () => ({}), createElement: canvas, addEventListener: () => {} },
    Path2D: blot(),
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    addEventListener: (type: string, hears: (event: unknown) => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), hears]);
    },
    removeEventListener: () => {},
    fetch: (url: string) => counted(() => new Response(new Uint8Array(read(String(url))))),
    replayBytes: (url: string) => counted(() => new Uint8Array(read(url)).buffer),
    replayModel: (loader: { parseAsync: (bytes: ArrayBuffer, base: string) => Promise<unknown> }, url: string) =>
      counted(() => loader.parseAsync(new Uint8Array(read(url)).buffer, "")),
    ...globals,
  });
  for (const file of Object.keys(shams))
    if (!existsSync(file)) throw new Error(`${file} has moved: name it anew in the replay's shams`);
  registerHooks({
    load: (url, context, next) => {
      const sham = Object.keys(shams).find((end) => url.endsWith(end));
      if (sham) return source(shams[sham]);
      if (/\.wasm($|\?)|[?&](url|raw)\b/.test(url)) return source("export default '';");
      if (url.endsWith(".json")) return source(`export default ${readFileSync(new URL(url), "utf8")};`);
      return next(url, context);
    },
  });
};
