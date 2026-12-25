import type { Folk } from "../folk";
import { world } from "../world";
import { type Game, register, type Row } from "./register";

export interface Spot { x: number; y: number }
export interface Stage { crowd: () => Folk | null; player: () => (Spot & { still: boolean }) | null; free: (x: number, y: number) => boolean }
export interface Round { step: (dt: number) => void; stop: () => void }
export interface Module { start: (stage: Omit<Stage, "crowd"> & { crowd: () => Folk }, row: Row) => Promise<Round> }
const modules = import.meta.glob<Module>("./*/index.ts");

export const games = (stage: Stage) => {
  let asked: Game | "none" = "none", round: Round | null = null, waits: (() => Promise<Module>) | null = null;
  const change = (to: Game | "none"): void => {
    if (to === asked) return;
    asked = to;
    round?.stop();
    round = null;
    waits = to === "none" ? null : modules[`./${to}/index.ts`];
  };
  world.on(({ game }) => change(game));
  change(world.get().game);
  const begin = async (load: () => Promise<Module>, crowd: () => Folk, game: Game): Promise<void> => {
    try {
      const next = await (await load()).start({ ...stage, crowd }, register[game]);
      if (asked === game && !round) round = next; else next.stop();
    } catch (e) { console.warn("no game", game, String(e)); world.set({ game: "none" }); }
  };
  return {
    now: () => round,
    step: (dt: number): void => {
      const crowd = stage.crowd();
      if (waits && crowd && asked !== "none") { const load = waits; waits = null; void begin(load, () => stage.crowd() ?? crowd, asked); }
      round?.step(dt);
    },
  };
};
