import type { Outline } from "../../../base/core/nearby-outlines.ts";
import type { State } from "../../../base/core/world-state-schema.ts";
import rules from "../../../base/drawing/screen-size-limits.json" with { type: "json" };
import { shareOf } from "../../../base/drawing/screen-size-limits.ts";
import type { Raised } from "../../ground/bridges/raised-surfaces.ts";
import type { Dial } from "../landmarks/clock.ts";
import looks from "../landmarks/looks.json" with { type: "json" };
import type { Through } from "../passages/passage-openings.ts";
import type { Level } from "./landmark-model.ts";
import { type PartRow, parted } from "./landmark-parts.ts";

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
  part?: PartRow;
}

const PICTURE = { high: 1762, angle: 68 },
  OFF = { near: 0.1, mid: 0.25, far: 0.9 };
export const unseen = (metres: number): number =>
  Math.round((metres * PICTURE.high) / (2 * Math.tan((PICTURE.angle * Math.PI) / 360)));
export const LEVELS: [Level, number][] = [
    ["close", unseen(OFF.near)],
    ["near", unseen(OFF.mid)],
    ["mid", unseen(OFF.far)],
    ["far", 12000],
  ],
  WITHOUT: typeof LEVELS = [LEVELS[0], ["near", 260], LEVELS[3]];
export const seenOn = (table: typeof LEVELS, high: number, file = ""): typeof LEVELS => {
  const share = shareOf(table === WITHOUT || rules.crude.includes(file) ? rules.plain : rules.middle, high);
  return table.map(([level, to], at) => [level, at < table.length - 1 ? to * share : to]);
};
const read = (file: string): Promise<Mark[]> =>
  fetch(`/models/${file}`).then((answer) => (answer.ok ? (answer.json() as Promise<Mark[]>) : []));
export const marks = async (): Promise<Mark[]> =>
  parted((await Promise.all(["index.json", `kit/parts-${looks.version}.json`].map(read))).flat());
export const levelsOf = ({ levels, mid, flock }: Pick<Mark, "levels" | "mid" | "flock">): Level[] =>
  (["close", "near", "mid", "far"] as const).filter((level) =>
    level === "mid" ? Boolean(mid) : (levels?.includes(level) ?? true) && !(flock && level === "far"),
  );
export const startsOf = (levels: Level[]): { level: Level; from: number }[] => {
  const table = (levels.includes("mid") ? LEVELS : WITHOUT).filter(([level]) => levels.includes(level));
  return table.map(([level], at) => ({ level, from: table[at - 1]?.[1] ?? 0 }));
};
