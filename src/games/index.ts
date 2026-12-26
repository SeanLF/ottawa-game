import type { Small } from "../rounds";
import type { Rolling } from "../taking/struck.ts";
import type * as THREE from "three";
import { show } from "../chrome/view";
import { input } from "../controls";
import type { Hit } from "../cursor";
import type { Struck } from "../crash";
import type { Folk } from "../folk";
import type { Triple } from "../furniture/aimed.ts";
import type { Traffic } from "../traffic";
import type { Board } from "./board";
import type { Grab } from "../player/hands";
import type { Post } from "../room";
import type { Coach } from "./zombies/shooter";
import { world } from "../world";
import { tempo } from "./tempo";
import type { Front } from "./shelter";
import { type Game, register, type Row } from "./register";

export interface Spot { x: number; y: number }
export interface Breaks { struck: (from: Triple, way: Triple, reach: number) => Struck | null; pane: (at: Triple, way: Triple, much: number) => "glass" | "open" | null; warms: () => void }
export interface View { scene: THREE.Scene; camera: THREE.PerspectiveCamera; hit: (px: number, py: number) => Hit | null; ray: (from: THREE.Vector3, way: THREE.Vector3, far: number) => Hit | null; seize: (to: Grab | null) => void; wall: (x: number, y: number) => boolean; push: (dx: number, dy: number) => void; warm: (things: readonly THREE.Object3D[]) => Promise<void>; /** What can be broken in the street: src/crash. Places and ways are east, north, up. */ breaks?: Breaks }
export interface Stage { walks: () => readonly number[][]; roads: () => import("../streets").Named[]; water: (x: number, y: number) => boolean; highway: (x: number, y: number) => boolean; crowd: () => Folk | null; /** Is this part of the city there already? Before that nobody knows how high its ground is. */ built: (x: number, y: number) => boolean; player: () => (Spot & { still: boolean; rides: boolean }) | null; free: (x: number, y: number) => boolean; shops: (x: number, y: number) => Iterable<Front>; view: View | null; street: () => Traffic | null; pose: () => Spot & { z: number; face: number; speed: number; /** Along its nose, below 0 backwards. */ ahead: number; drift: number; ride: string | null; sits?: object | null; /** Off the ground on his own legs, and how high. */ air?: { over: number } | null }; turn: (face: number) => void; /** What comes along the streets and rails now, and how it throws him. */ rolling: () => readonly Rolling[]; throws: (vx: number, vy: number, up: number, lies?: number, /** It pushes him by its own shape. */ shaped?: boolean) => boolean; rises: () => void; /** The small snow machines at work around him. */ machines: () => readonly Small[]; /** What is over the street: how high the ground or the roof is at a place, whether a roof is over him, and the buses. */ above?: { top: (x: number, y: number) => number; covered: () => boolean; buses: () => readonly Coach[] }; /** One more snow machine, that is his. */ lends?: (fleet: string, at: Spot & { face: number }) => Small | null; /** To a place far away, behind the loading screen if it does not stand yet. */ brings: (x: number, y: number) => void; /** Before a judge, where he may look round and not walk; null lets him go. */ docks: (to: { x: number; y: number; z: number; level: number; look: number } | null) => void; stands: (kinds: readonly string[], x: number, y: number, far: number) => (Spot & { kind: string; face: number; seed: number })[]; ground: (x: number, y: number) => number; posts: (x: number, y: number, room: number) => readonly Post[] }
export interface Round { step: (dt: number, out: boolean) => void; stop: () => void; eyes?: (camera: THREE.PerspectiveCamera) => void }
export interface Module { start: (stage: Omit<Stage, "crowd"> & { crowd: () => Folk; board: (now: Board | null) => void }, row: Row) => Promise<Round> }
const modules = import.meta.glob<Module>("./*/index.ts");

export const games = (stage: Stage) => {
  let asked: Game | "none" = "none", round: Round | null = null, waits: (() => Promise<Module>) | null = null;
  const board = (now: Board | null): void => { show("game", now); input.layer("over", now?.again ?? false); };
  const begins = (to: Game | "none"): void => {
    if (asked !== "none") input.layer(asked, false);
    asked = to;
    round?.stop();
    round = null;
    tempo.even();
    board(null);
    waits = to === "none" ? null : modules[`./${to}/index.ts`];
  };
  const change = (to: Game | "none"): void => { if (to !== asked) begins(to); };
  world.on(({ game }) => change(game));
  change(world.get().game);
  input.on("again", () => begins(asked));
  const begin = async (load: () => Promise<Module>, crowd: () => Folk, game: Game): Promise<void> => {
    try {
      const next = await (await load()).start({ ...stage, crowd, board }, register[game]);
      if (asked === game && !round) { round = next; input.layer(game, true); } else next.stop();
    } catch (e) { console.warn("no game", game, String(e)); world.set({ game: "none" }); }
  };
  return {
    now: () => round,
    eyes: (camera: THREE.PerspectiveCamera): void => { round?.eyes?.(camera); },
    step: (dt: number, out: boolean): void => {
      const crowd = stage.crowd();
      if (out && waits && crowd && asked !== "none") { const load = waits; waits = null; void begin(load, () => stage.crowd() ?? crowd, asked); }
      round?.step(dt, out && input.layers.every((l) => l === asked || l === "wheel" || l === "thumb" || l === "riding"));
    },
  };
};
