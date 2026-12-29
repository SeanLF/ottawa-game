import type { Raised } from "../bridge/raised.ts";
import type { Outline } from "../core/around.ts";
import type { State } from "../core/state.ts";
import type { Dial } from "../parts/clock.ts";
import type { Through } from "../through/open.ts";
import looks from "../parts/looks.json" with { type: "json" };
import type { Level } from "./landmark-model.ts";

type City = "today" | "solarpunk";
export interface Mark {
  name: string;
  file: string;
  x: number;
  y: number;
  z: number;
  turn: number;
  own: number[];
  r: number;
  mx: number;
  my: number;
  levels?: Level[];
  mid?: boolean;
  clear?: number;
  cities?: City[];
  shops?: boolean;
  flock?: string;
  fire?: [number, number];
  clears?: [number, number, number][];
  walls?: Outline[];
  felled?: [number, number][];
  by?: string;
  outside?: boolean;
  decks?: Raised[];
  edges?: number[];
  free?: [number, number, number][];
  instead?: [string, number];
  through?: Through[];
  only?: State["style"][];
  dial?: Dial;
  vapour?: number[][];
}

export const LEVELS: [Level, number][] = [
    ["close", 45],
    ["near", 130],
    ["mid", 700],
    ["far", 12000],
  ],
  WITHOUT: typeof LEVELS = [LEVELS[0], ["near", 260], LEVELS[3]];
const read = (file: string): Promise<Mark[]> =>
  fetch(`/models/${file}`).then((answer) => (answer.ok ? (answer.json() as Promise<Mark[]>) : []));
export const marks = async (): Promise<Mark[]> =>
  (await Promise.all(["index.json", `kit/parts-${looks.version}.json`].map(read))).flat();
export const levelsOf = ({ levels, mid, flock }: Pick<Mark, "levels" | "mid" | "flock">): Level[] =>
  (["close", "near", "mid", "far"] as const).filter((level) =>
    level === "mid" ? Boolean(mid) : (levels?.includes(level) ?? true) && !(flock && level === "far"),
  );
export const startsOf = (levels: Level[]): { level: Level; from: number }[] => {
  const table = (levels.includes("mid") ? LEVELS : WITHOUT).filter(([level]) => levels.includes(level));
  return table.map(([level], at) => ({ level, from: table[at - 1]?.[1] ?? 0 }));
};
