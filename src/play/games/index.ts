import type * as THREE from "three";
import { cityOf } from "../../base/city-styles/city.ts";
import type { Board } from "../../base/contracts/board.ts";
import type { Hand } from "../../base/contracts/hand.ts";
import type { Post } from "../../base/core/body-collision.ts";
import { input } from "../../base/core/controls.ts";
import { ask, still } from "../../base/core/runtime-globals.ts";
import { hush, note, see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { gameOf } from "../../base/core/world-state-schema.ts";
import type { Hit } from "../../interface/browser-page/ground-cursor.ts";
import type { Struck } from "../../life/crashes/index.ts";
import type { Folk } from "../../life/people/person.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import doorSize from "../../place/buildings/interiors/doors.json" with { type: "json" };
import { outOf } from "../../place/buildings/interiors/doorway-lanes.ts";
import type { Triple } from "../../place/street/furniture/aimed-surface.ts";
import { mayHold } from "../character/age-limits.ts";
import { chosen } from "../character/current-character.ts";
import type { Grab } from "../player/hands.ts";
import type { Rolling } from "../police/vehicle-hit.ts";
import type { Front } from "./doorway-shelter.ts";
import { type Game, type Row, register, roundHand } from "./game-table.ts";
import { trial } from "./goose/rules.ts";
import type { Hull } from "./shared/vehicle-list.ts";
import { tempo } from "./slow-motion.ts";
import type { Coach } from "./zombies/shooter.ts";

export interface Spot {
  x: number;
  y: number;
}
interface Breaks {
  struck: (from: Triple, way: Triple, reach: number) => Struck | null;
  pane: (at: Triple, way: Triple, much: number) => "glass" | "open" | null;
  warms: () => void;
}
export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hit: (px: number, py: number) => Hit | null;
  ray: (from: THREE.Vector3, way: THREE.Vector3, far: number) => Hit | null;
  seize: (to: Grab | null) => void;
  wall: (x: number, y: number) => boolean;
  push: (dx: number, dy: number) => void;
  breaks?: Breaks;
}
export interface Stage {
  yard?: import("../police/tow-lift").Yard["yard"];
  under?: (x: number, y: number) => string | null;
  mall?: () => import("../../place/buildings/interiors").Inside | null;
  house?: () => import("../../place/buildings/interiors").Inside | null;
  floorLevel?: () => number | null;
  howLow?: () => number;
  walks: () => readonly number[][];
  roads: () => import("../../place/ground/roads/street-names").Named[];
  water: (x: number, y: number) => boolean;
  highway: (x: number, y: number) => boolean;
  crowd: () => Folk | null;
  built: (x: number, y: number) => boolean;
  player: () => (Spot & { still: boolean; rides: boolean }) | null;
  free: (x: number, y: number) => boolean;
  shops: (x: number, y: number) => Iterable<Front>;
  view: View | null;
  street: () => Traffic | null;
  vehicles?: () => readonly Hull[];
  pose: () => Spot & {
    z: number;
    face: number;
    speed: number;
    ahead: number;
    goes?: { x: number; y: number };
    drift: number;
    stands: boolean;
    grinds?: number;
    trips?: boolean;
    ride: string | null;
    sits?: object | null;
    air?: { over: number } | null;
  };
  turn: (face: number) => void;
  rolling: () => readonly Rolling[];
  throws: (vx: number, vy: number, up: number, lies?: number, shaped?: boolean) => boolean;
  thrownOut?: (vx: number, vy: number, speed: number) => boolean;
  rises: () => void;
  pushes?: (vx: number, vy: number, spin: number) => void;
  machines: () => readonly Small[];
  above?: {
    top: (x: number, y: number) => number;
    covered: () => boolean;
    buses: () => readonly Coach[];
  };
  lends?: (fleet: string, at: Spot & { face: number }) => Small | null;
  brings: (x: number, y: number, cut?: boolean) => void;
  open: () => boolean;
  loaded: (x: number, y: number, hall?: string) => boolean;
  docks: (to: { x: number; y: number; z: number; level: number | null; look: number } | null) => void;
  stands: (
    kinds: readonly string[],
    x: number,
    y: number,
    far: number,
  ) => (Spot & { kind: string; face: number; seed: number })[];
  ground: (x: number, y: number) => number;
  posts: (x: number, y: number, room: number) => readonly Post[];
}
interface Round {
  step: (dt: number, out: boolean) => void;
  stop: () => void;
  again?: () => void;
  uses?: () => boolean;
  eyes?: (camera: THREE.PerspectiveCamera) => void;
}
export interface Module {
  start: (
    stage: Omit<Stage, "crowd"> & { crowd: () => Folk; board: (now: Board | null) => void },
    row: Row,
    signal?: AbortSignal,
  ) => Promise<Round>;
}
const modules = import.meta.glob<Module>("./*/index.ts");

export const games = (stage: Stage) => {
  let asked: Game | "none" = "none",
    round: Round | null = null,
    waits: (() => Promise<Module>) | null = null;
  let loading: AbortController | null = null,
    kept: Hand | null = null,
    offerAt = -Infinity,
    near = false;
  const poster = "Help a goose out of the mall";
  const fits = (): boolean => {
    const hall = stage.mall?.(),
      { x, y } = stage.pose();
    return (
      cityOf(world.get().style).goose &&
      !!hall &&
      hall.plan.doors.some(
        (d) =>
          d.to === "Rideau Street" &&
          outOf(d, x, y) >= doorSize.front &&
          Math.hypot(x - d.at[0], y - d.at[1]) < trial.offer,
      )
    );
  };
  input.on("invite", () => {
    if (world.get().game !== "none") return round?.uses?.() ?? false;
    if (!near || !fits()) return false;
    hush();
    world.set({ game: "goose" });
    return true;
  });
  const board = (now: Board | null): void => {
    show("game", now);
    input.layer("over", now?.again ?? false);
  };
  const handOver = (was: Game | "none", to: Game | "none"): void => {
    if (was !== "none") {
      const back = roundHand(null, see("hand"), kept);
      kept = back.kept;
      show("hand", mayHold(chosen().age, back.hand) ? back.hand : "empty");
    }
    if (to !== "none") {
      const now = roundHand(gameOf(to).hands, see("hand"), null);
      kept = now.kept;
      show("hand", mayHold(chosen().age, now.hand) ? now.hand : "empty");
    }
  };
  const begins = (to: Game | "none"): void => {
    if (asked !== "none") input.layer(asked, false);
    const was = asked;
    asked = to;
    loading?.abort();
    loading = null;
    round?.stop();
    round = null;
    handOver(was, to);
    if (to === "goose") input.layer("goose", true);
    tempo.even();
    board(null);
    waits = to === "none" ? null : modules[`./${to}/index.ts`];
  };
  const change = (to: Game | "none"): void => {
    if (to !== asked) begins(to);
  };
  world.on(() => {
    const { game, style } = world.get();
    if (game === "goose" && !cityOf(style).goose) world.set({ game: "none" });
    else change(game);
  });
  if (still && /^[123]$/.test(ask.get("gooseStep") ?? "") && cityOf(world.get().style).goose)
    world.set({ game: "goose" });
  else if (world.get().game === "goose" && !cityOf(world.get().style).goose) world.set({ game: "none" });
  else change(world.get().game);
  input.on("again", () => {
    if (round?.again) round.again();
    else begins(asked);
  });
  const begin = async (load: () => Promise<Module>, crowd: () => Folk, game: Game): Promise<void> => {
    const run = (loading = new AbortController());
    try {
      const next = await (await load()).start({ ...stage, crowd, board }, register[game], run.signal);
      if (!run.signal.aborted && asked === game && !round) {
        round = next;
        input.layer(game, true);
      } else next.stop();
    } catch (e) {
      if (run.signal.aborted) return;
      console.warn("no game", game, String(e));
      world.set({ game: "none" });
    }
  };
  return {
    now: () => round,
    eyes: (camera: THREE.PerspectiveCamera): void => {
      round?.eyes?.(camera);
    },
    step: (dt: number, out: boolean): void => {
      const crowd = stage.crowd();
      const atDoor = out && asked === "none" && fits();
      if (atDoor && (!near || performance.now() - offerAt > 2800)) {
        offerAt = performance.now();
        note({ symbol: "", says: poster, action: "arms" }, 3200);
      }
      if (!atDoor && near && see("notice").says === poster) hush();
      near = atDoor;
      const canStart = asked === "goose" ? !!stage.mall?.() : out;
      if (canStart && waits && crowd && asked !== "none") {
        const load = waits;
        waits = null;
        void begin(load, () => stage.crowd() ?? crowd, asked);
      }
      round?.step(
        dt,
        (asked === "goose" || out) &&
          input.layers.every((l) => l === asked || l === "wheel" || l === "thumb" || l === "riding"),
      );
    },
  };
};
