import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fixPage } from "../../base/replay/fixed-page.ts";

const grow = path.join(process.env.OTTAWA_WORKSHOP ?? path.join(homedir(), "Developer/ottawa-workshop"), "grow");
export const CITY = path.join(grow, "cache/city/drives.json");
export const PAGE = path.join(grow, "page");
export const WALKS = path.join(grow, "cache/city/walks.json");
export const here = existsSync(CITY) && existsSync(PAGE);
export const asked = new Map<string, Buffer>();
const fileOf = (url: string): string => {
  const { pathname } = new URL(url, "http://city.test");
  if (pathname === "/walks") return WALKS;
  return pathname === "/drives" ? CITY : path.join(PAGE, pathname);
};
const read = (url: string): Buffer => {
  const file = fileOf(url),
    had = asked.get(file) ?? readFileSync(file);
  asked.set(file, had);
  return had;
};
export const heard: unknown[] = [];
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

export const page = (seed: number, more: Record<string, string> = {}): void => {
  fixPage({
    seed,
    start: Date.UTC(2026, 5, 16, 12),
    shams: { ...SHAMS, ...more },
    read,
    globals: { replaySaid: (what: unknown) => heard.push(what) },
  });
};
