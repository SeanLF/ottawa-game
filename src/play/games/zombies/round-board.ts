import type { Board } from "../../../base/contracts/board.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { aside } from "../../police/foot-pursuit.ts";
import { falls } from "./game-over.ts";
import type { Horde } from "./horde-entries.ts";
import { heartsOf } from "./player-hearts.ts";
import type { Weapon } from "./player-weapon.ts";
import type { RoundState } from "./round-state.ts";
import { runs } from "./zombie-ai.ts";
import type { Being } from "./zombie-mind.ts";
import type { Setting } from "./zombie-row.ts";

const WARNS = 11,
  HALF = 0.7,
  ROW = 3;

interface Needs {
  setting: Setting;
  coming: () => Horde;
  weapon: () => Weapon;
  lineOf: (t: number) => string;
  first: number;
}
type Tide = ReturnType<Horde["state"]>;

const arrowsOf = (undead: readonly Being[]): number[] =>
  undead
    .map((b) => ({ b, far: Math.hypot(b.x - me.x, b.y - me.y) }))
    .filter(({ far }) => far < WARNS)
    .sort((p, q) => p.far - q.far)
    .slice(0, 3)
    .map(({ b }) => aside(me, me.look, b, HALF))
    .filter((turn) => turn !== null)
    .map((turn) => Math.round(turn * 10) / 10);

const ammoCounts = (weapon: Weapon, rounds: number | null, spare: number | undefined): NonNullable<Board["counts"]> => {
  if (rounds === null) return [];
  const { dry, low } = weapon;
  return [
    {
      says: "rounds",
      value: rounds,
      ...(dry() ? { tone: "#ff3b30" } : low() && { tone: "#ff9500" }),
      ...(spare !== undefined && { more: spare }),
    },
  ];
};

const waveCount = (
  { undead, sick }: RoundState,
  { setting: { rules }, first }: Needs,
  at: Tide,
  t: number,
): NonNullable<Board["counts"]>[number] =>
  at?.phase === "rests" && !undead.length
    ? { says: `s to wave ${at.wave + 1}`, value: Math.max(0, Math.ceil(rules.rest - (t - at.since))) }
    : {
        says: `left in wave ${at?.phase === "rests" ? at.wave : (at?.wave ?? first) + 1}`,
        value: (at?.phase === "comes" ? at.left : 0) + undead.length + sick,
      };

const countsOf = (
  state: RoundState,
  needs: Needs,
  { rounds, spare }: { rounds: number | null; spare?: number },
  at: Tide,
  t: number,
): NonNullable<Board["counts"]> => {
  const weapon = needs.weapon(),
    row = runs(state.run, t),
    { pocket } = state;
  return [
    ...ammoCounts(weapon, rounds, spare),
    ...(pocket ? [{ says: pocket === 1 ? "grenade" : "grenades", value: pocket }] : []),
    waveCount(state, needs, at, t),
    ...(row < ROW ? [] : [{ says: "In a row", value: row }]),
  ];
};

const heldNow = ({ gun }: Weapon) => ({
  spare: undefined,
  ...(gun?.state() ?? { up: false, aim: 0, rounds: 0, hits: 0 }),
});

const fallenView = (state: RoundState): boolean => {
  const { ends } = state,
    age = ends ? performance.now() / 1000 - ends.since : 0,
    card = ends !== null && falls(age).card;
  if (ends?.bitten) {
    me.x = state.lay.x;
    me.y = state.lay.y;
  }
  return card;
};

export const roundBoard = (state: RoundState, needs: Needs) => {
  const {
    setting: { stage, rules },
    coming,
    weapon,
    lineOf,
  } = needs;
  return (t: number): void => {
    const { ends, over } = state,
      card = fallenView(state),
      { gun } = weapon(),
      { up: held, aim, rounds, hits, spare } = heldNow(weapon()),
      at = coming().state(),
      board: Board = {
        ammo: gun?.left(),
        ...(!over && { arrows: arrowsOf(state.undead) }),
        hearts: [Math.max(0, heartsOf(state, rules) - state.bitten), heartsOf(state, rules)],
        counts: countsOf(state, needs, { rounds, spare }, at, t),
        sight: held ? (aim > 0.5 ? "aim" : "hip") : "off",
        hits,
        hurts: state.bitten,
        line: lineOf(t),
        drained: ends?.bitten ?? false,
        end: card ? ends?.end : undefined,
        again: card && over !== "",
      },
      key = JSON.stringify(board);
    if (key !== state.told) {
      state.told = key;
      stage.board(board);
    }
  };
};
