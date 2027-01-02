import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { homedir } from "node:os";
import path from "node:path";

const grow = path.join(process.env.OTTAWA_WORKSHOP ?? path.join(homedir(), "Developer/ottawa-workshop"), "grow");
export const CITY = path.join(grow, "cache/city/drives.json");
export const PAGE = path.join(grow, "page");
export const here = existsSync(CITY) && existsSync(PAGE);
export const asked = new Map<string, Buffer>();
const fileOf = (url: string): string => {
  const { pathname } = new URL(url, "http://city.test");
  return pathname === "/drives" ? CITY : path.join(PAGE, pathname);
};
const read = (url: string): Buffer => {
  const file = fileOf(url),
    had = asked.get(file) ?? readFileSync(file);
  asked.set(file, had);
  return had;
};
export const time = { ms: 0 };
export const heard: unknown[] = [];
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
const NOW = Date.UTC(2026, 5, 16, 12);
class Fixed extends Date {
  constructor(...to: unknown[]) {
    super(...((to.length ? to : [NOW + time.ms]) as [number]));
  }
  static override now(): number {
    return NOW + time.ms;
  }
}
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
const SHAMS: Record<string, string> = {
  "src/base/asset-loading/binary.ts":
    "export const modelOf = (loader, url) => globalThis.replayModel(loader, url); export const bytesOf = (url) => globalThis.replayBytes(url);",
  "src/life/people/passengers.ts":
    "export const passengers = async () => ({ begin: () => {}, put: () => {}, end: () => {} });",
  "src/place/buildings/old-town/horse-teams.ts": `export const teams = async () => ({
    harness: (drawn, chance) => ({ sits: drawn.at.map((_, k) => ({ who: Math.floor(chance() * 8), own: k })), turn: 0, fell: 0, gone: false }),
    show: (team, drawn, place, v, face, x, y, z, dt) => { team.turn = (team.turn + v * dt) % 1; },
    loosen: (team, way) => ({ horse: { face: way }, people: team.sits.map(({ who }) => "driver " + who) }),
  });`,
  "src/base/sound/sample-events.ts":
    "export const recorded = () => ({ wants: () => {}, say: (what, from, how) => globalThis.replaySaid([what, from?.left, from?.far, how?.rate]) });",
};

export const page = (seed: number): void => {
  let s = seed;
  Math.random = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  performance.now = () => time.ms;
  Object.assign(globalThis, {
    Date: Fixed,
    self: globalThis,
    location: new URL("http://city.test/"),
    sessionStorage: store(),
    localStorage: store(),
    document: { getElementById: () => ({}), createElement: canvas, addEventListener: () => {} },
    Path2D: blot(),
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    addEventListener: () => {},
    removeEventListener: () => {},
    fetch: (url: string) => counted(() => new Response(new Uint8Array(read(String(url))))),
    replayBytes: (url: string) => counted(() => new Uint8Array(read(url)).buffer),
    replaySaid: (what: unknown) => heard.push(what),
    replayModel: (loader: { parseAsync: (bytes: ArrayBuffer, base: string) => Promise<unknown> }, url: string) =>
      counted(() => loader.parseAsync(new Uint8Array(read(url)).buffer, "")),
  });
  for (const file of Object.keys(SHAMS))
    if (!existsSync(file)) throw new Error(`${file} has moved: name it anew in SHAMS`);
  registerHooks({
    load: (url, context, next) => {
      const sham = Object.keys(SHAMS).find((end) => url.endsWith(end));
      if (sham) return source(SHAMS[sham]);
      if (/\.wasm($|\?)|[?&](url|raw)\b/.test(url)) return source("export default '';");
      if (url.endsWith(".json")) return source(`export default ${readFileSync(new URL(url), "utf8")};`);
      return next(url, context);
    },
  });
};
