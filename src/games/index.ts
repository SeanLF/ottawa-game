import { cityOf } from "../cities/city";
import { chosen } from "../you/who";
import { mayHold } from "../you/young.ts";
import type { Small } from "../traffic/rounds";
import type { Rolling } from "../taking/struck.ts";
import type * as THREE from "three";
import { hush, note, see, show } from "../chrome/view";
import { ask, still } from "../core/core";
import { trial } from "./goose/rules.ts";
import { outOf } from "../inside/lanes.ts";
import doorSize from "../inside/doors.json";
import { input } from "../core/controls";
import type { Hit } from "../page/cursor";
import type { Struck } from "../crash";
import type { Folk } from "../people/folk";
import type { Triple } from "../furniture/aimed.ts";
import type { Traffic } from "../traffic/traffic";
import type { Board } from "./board";
import type { Grab } from "../player/hands";
import type { Post } from "../core/room";
import type { Coach } from "./zombies/shooter";
import { world } from "../core/world";
import { tempo } from "./tempo";
import type { Front } from "./shelter";
import { type Game, register, type Row } from "./register";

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
  warm: (
    things: readonly THREE.Object3D[],
    /** The room they are in, when it is not the street. */ room?: THREE.Scene,
  ) => Promise<void> /** What can be broken in the street: src/crash. Places and ways are east, north, up. */;
  breaks?: Breaks;
}
export interface Stage {
  /** The parked car in a yard that is nearest. */ yard?: import("../taking/hoist").Yard["yard"] /** What the ground is made of here; null while its picture is on the way. */;
  under?: (x: number, y: number) => string | null;
  mall?: () => import("../inside").Inside | null /** The house he is in, whichever it is. */;
  house?: () => import("../inside").Inside | null;
  floorLevel?: () => number | null;
  howLow?: () => number;
  walks: () => readonly number[][];
  roads: () => import("../road/streets").Named[];
  water: (x: number, y: number) => boolean;
  highway: (x: number, y: number) => boolean;
  crowd: () => Folk | null /** Is this part of the city there already? Before that nobody knows how high its ground is. */;
  built: (x: number, y: number) => boolean;
  player: () => (Spot & { still: boolean; rides: boolean }) | null;
  free: (x: number, y: number) => boolean;
  shops: (x: number, y: number) => Iterable<Front>;
  view: View | null;
  street: () => Traffic | null;
  pose: () => Spot & {
    z: number;
    face: number;
    speed: number /** Along its nose, below 0 backwards. */;
    ahead: number /** The way he goes, metres a second east and north. */;
    goes?: { x: number; y: number };
    drift: number /** His feet are on the street, a deck or a roof. */;
    stands: boolean /** How fast he scrapes along a wall. */;
    grinds?: number /** Taken somewhere by the map, not by himself. */;
    trips?: boolean;
    ride: string | null;
    sits?: object | null /** Off the ground on his own legs, and how high. */;
    air?: { over: number } | null;
  };
  turn: (face: number) => void /** What comes along the streets and rails now, and how it throws him. */;
  rolling: () => readonly Rolling[];
  throws: (
    vx: number,
    vy: number,
    up: number,
    lies?: number,
    /** It pushes him by its own shape. */ shaped?: boolean,
  ) => boolean;
  rises: () => void /** Another car pushes his: more speed that way, and a turn in radians a second. */;
  pushes?: (vx: number, vy: number, spin: number) => void /** The small snow machines at work around him. */;
  machines: () => readonly Small[] /** What is over the street: how high the ground or the roof is at a place, whether a roof is over him, and the buses. */;
  above?: {
    top: (x: number, y: number) => number;
    covered: () => boolean;
    buses: () => readonly Coach[];
  } /** One more snow machine, that is his. */;
  lends?: (
    fleet: string,
    at: Spot & { face: number },
  ) => Small | null /** To a place far away, behind the loading screen if it does not stand yet. */;
  brings: (x: number, y: number) => void /** Before a judge, where he may look round and not walk; null lets him go. */;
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
  again?: () => void /** He takes or uses what the game offers him at this spot; false when there is nothing. */;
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
    hand: ReturnType<typeof see<"hand">> = "empty",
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
  const begins = (to: Game | "none"): void => {
    if (asked !== "none") input.layer(asked, false);
    const was = asked;
    asked = to;
    loading?.abort();
    loading = null;
    round?.stop();
    round = null;
    if (was === "goose") show("hand", mayHold(chosen().age, hand) ? hand : "empty");
    if (to === "goose") {
      hand = see("hand");
      show("hand", "empty");
      input.layer("goose", true);
    }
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
