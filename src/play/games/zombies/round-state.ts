import type { End } from "../../../base/contracts/board.ts";
import { isYoung } from "../../character/age-limits.ts";
import { chosen } from "../../character/current-character.ts";
import type { Spot } from "..";
import type { Place } from "../protected-places.ts";
import type { Tally } from "./game-over.ts";
import { grenades } from "./grenades.ts";
import type { Tin } from "./supply-crates.ts";
import { NONE, type Run } from "./zombie-ai.ts";
import type { Being } from "./zombie-mind.ts";

export interface RoundState {
  exit: Place | null;
  asked: number;
  supply: Place | null;
  offered: Place | null;
  stockedAt: number;
  occupied: number;
  previous: Set<Being>;
  bitten: number;
  extra: number;
  mends: number;
  stopped: boolean;
  undead: Being[];
  sick: number;
  loud: (Spot & { t: number; far: number; sure: boolean }) | null;
  wrong: number;
  unhurt: number;
  begun: number;
  over: "" | "bitten" | "won";
  shove: Spot;
  told: string;
  groans: number;
  run: Run;
  wave: number;
  held: boolean;
  by: string;
  saved: number;
  side: number;
  ends: { since: number; bitten: boolean; end: End } | null;
  lay: Spot;
  wins: Tally;
  last: Tally;
  found: { t: number; says: string };
  downs: Record<string, number>;
  gifts: Tin[];
  dry: number;
  pocket: number;
  short: number;
  wasShort: boolean;
}

export const startState = (first: number): RoundState => {
  const wins = { downs: 0, heads: 0, saved: 0 };
  return {
    exit: null,
    asked: -9,
    supply: null,
    offered: null,
    stockedAt: 0,
    occupied: 0,
    previous: new Set(),
    bitten: 0,
    extra: 0,
    mends: Infinity,
    stopped: false,
    undead: [],
    sick: 0,
    loud: null,
    wrong: -99,
    unhurt: 0,
    begun: -1,
    over: "",
    shove: { x: 0, y: 0 },
    told: "",
    groans: 0,
    run: NONE,
    wave: first,
    held: false,
    by: "",
    saved: 0,
    side: 1,
    ends: null,
    lay: { x: 0, y: 0 },
    wins,
    last: { ...wins },
    found: { t: -99, says: "" },
    downs: {},
    gifts: [],
    dry: 0,
    pocket: isYoung(chosen().age) ? 0 : grenades.starts,
    short: -99,
    wasShort: false,
  };
};
export const carries = (state: RoundState, more: number): void => {
  if (!isYoung(chosen().age)) state.pocket = Math.min(grenades.holds, state.pocket + more);
};
