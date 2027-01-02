import type { Board } from "./board.ts";
import type { Control, Device, Family } from "./controls.ts";
import type { Hand } from "./hand.ts";
import type { Hint } from "./hint.ts";
import type { List, Mode, Station } from "./radio.ts";
import type { Tab } from "./tabs.ts";

export interface Duelling {
  lock: "none" | "takes" | "on";
  missiles: readonly [now: number, of: number];
  flares: readonly [now: number, of: number];
  wave: readonly [now: number, of: number] | null;
  warned: boolean;
  quiet: boolean;
}
export type MapSize = "small" | "near" | "large";
export type StatsSize = "off" | "small" | "large";
export type SheetName = "none" | "world" | "player" | "shop" | Tab;
export interface Notice {
  symbol: string;
  says: string;
  action?: string;
  accept?: () => void;
  other?: { says: string; action: string };
}
export interface Radio {
  song: { id: string; title: string; author: string; list: List } | null;
  station: Station;
  on: boolean;
  since: number;
  loved: readonly string[];
  never: readonly string[];
  tuning: string | null;
  dead: readonly string[];
  dial: Mode | null;
  aimed: string;
  dials: number;
}
export type Leaf =
  "" | "load" | "credits" | `credits ${string}` | "about" | "privacy" | "you" | "data" | "export" | "import";
export interface View {
  game: Board | null;
  duel: Duelling | null;
  dream: number;
  device: Device;
  family: Family;
  touchpad: boolean;
  keys: readonly Control[];
  map: MapSize;
  held: boolean;
  floor: number | null;
  floors: number[];
  sheet: SheetName;
  about: string;
  page: Leaf;
  row: string;
  tab: "desk" | "pad";
  stats: StatsSize;
  place: string;
  limit: number;
  over: boolean;
  step: string;
  hint: Hint | null;
  sizing: boolean;
  notice: Notice;
  told: boolean;
  fed: number;
  finding: boolean;
  telling: boolean;
  mute: boolean;
  radio: Radio;
  ready: boolean;
  named: boolean;
  broken: boolean;
  drawn: boolean;
  hand: Hand;
  wheel: { by: string; page: number; at: number | null } | null;
  quick: readonly string[];
}
