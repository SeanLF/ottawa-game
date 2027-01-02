import type { Board } from "../../base/contracts/board.ts";
import { input } from "../../base/core/controls.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { HELI } from "../../life/aircraft/helicopter-kinds.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { escorting } from "../air-combat/escort-mission.ts";
import { register } from "../games/game-table.ts";
import { aces } from "../player/aerobatics.ts";
import { worn } from "../player/current-vehicle.ts";
import { signal } from "../rides/horn-signals.ts";
import type { wanted } from "./law-enforcement.ts";
import type { Turn } from "./police-frame.ts";
import { WRECK } from "./ram.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { armed } from "./weapon-reactions.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  force: ReturnType<typeof escorting>;
}

type Held = NonNullable<ReturnType<ReturnType<typeof armed>["state"]>>;

const SIGNALS = 8,
  GUIDES = 7,
  EMPTY: Board = { counts: [], sight: "off", hits: 0, hurts: 0, line: "", again: false },
  ROOMS = new Set(["riding", "fighter", "dogfight", "armed", "wheel", "thumb", ...Object.keys(register)]);

const flightKeys = (kind: number) =>
  kind >= HELI
    ? [
        { action: "rise", says: "Climb" },
        { action: "sink", says: "Come down" },
      ]
    : input.device() === "pad"
      ? [
          { action: "rise", says: "Faster" },
          { action: "look", says: "Climb" },
        ]
      : [
          { action: "walk", says: "Faster" },
          { action: "rise", says: "Climb" },
        ];
const ringsOf = ({ force }: Needs, took: number, t: number) =>
  force.hint() ??
  aces.hint(t, me.lift) ??
  (jet.now
    ? t - took < SIGNALS
      ? flightKeys(jet.now.kind)
      : []
    : signal.says && (signal.siren || t - signal.since < SIGNALS)
      ? [{ action: "signal", says: signal.says }]
      : []);
const armsOf = (now: Held, guides: boolean) => ({
  counts: now.rounds === null ? [] : [{ says: now.loads ? "Loading" : now.says, value: now.rounds }],
  ...(guides && {
    keys: [
      now.rounds === null
        ? { action: "fire", says: now.id === "fingergun" ? "Pew" : "Swing" }
        : { action: input.device() === "pad" ? "arms" : "board", says: "Load" },
      { action: "wheel", says: "Put away" },
    ],
  }),
});
const sightOf = (now: Held | null | undefined, up: boolean): Board["sight"] =>
  !now || !up || !now.free ? "off" : now.scope && now.aim > 0.85 ? "scope" : now.aim > 0.5 ? "aim" : "hip";

const boardOf = (
  leaves: Board | null,
  now: Held | null | undefined,
  hurt: number,
  rings: ReturnType<typeof ringsOf>,
  guides: boolean,
) => {
  const up = now?.up ?? false;
  return leaves || up || hurt || rings.length
    ? {
        ...(leaves ?? EMPTY),
        ...(now && up && armsOf(now, guides)),
        ...(hurt && { steel: Math.round(((WRECK - hurt) / WRECK) * 100) }),
        ...(rings.length && !(up && guides) && { keys: rings }),
        sight: sightOf(now, up),
        hits: now?.hits ?? 0,
      }
    : null;
};

const boards = (state: TheftState, needs: Needs) => {
  let took = -99,
    told = "null",
    drawn = -99;
  const shows = (): void => {
    const now = state.gun?.state(),
      up = now?.up ?? false,
      t = uni.uT.value;
    if (!up) drawn = t;
    if (!jet.now) took = t;
    const leaves = needs.law.board(),
      hurt = Math.round(jet.now ? (jet.now.harm ?? 0) * WRECK : worn.now),
      rings = ringsOf(needs, took, t),
      board = boardOf(leaves, now, hurt, rings, t - drawn < GUIDES),
      next = JSON.stringify(board);
    if (next !== told) {
      told = next;
      show("game", board);
    }
  };
  return {
    shows,
    forgets: (): void => {
      told = "";
    },
  };
};

export const policeBoard = (state: TheftState, needs: Needs) => {
  const { site, law } = needs,
    { shows, forgets } = boards(state, needs);
  return (turn: Turn): void => {
    const { dt, out, here, pose } = turn;
    turn.roofed = out && !jet.now && !pose.ride && site.above !== undefined && me.lift > 1 && pose.stands;
    const { game } = world.get();
    turn.ready = out && input.layers.every((l) => ROOMS.has(l));
    state.gun?.rest(game !== "none", true);
    const house = game === "none" ? (site.house?.() ?? null) : null;
    if (game === "none") {
      state.gun?.step(dt, turn.ready && (here !== null || turn.roofed) && !law.held(), {
        house,
        may: house !== null && input.layers.every((l) => ROOMS.has(l)) && !law.held() && !pose.sits,
        stands: pose.stands,
      });
      shows();
    } else forgets();
  };
};
