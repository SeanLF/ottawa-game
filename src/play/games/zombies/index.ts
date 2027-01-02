import type { Module } from "..";
import { marker } from "../objective-marker.ts";
import { grenadeThrows } from "./grenade-throws.ts";
import { type Horde, hordeEntries } from "./horde-entries.ts";
import { noise } from "./melee-sounds.ts";
import { playerBites } from "./player-bites.ts";
import { heals } from "./player-hearts.ts";
import { playerWeapon, type Weapon } from "./player-weapon.ts";
import { roundBoard } from "./round-board.ts";
import { roundEnd } from "./round-end.ts";
import { beginFrame, framePhases, startFrame } from "./round-frame.ts";
import { eyesOf, roundLeaving } from "./round-leaving.ts";
import { startState } from "./round-state.ts";
import { statusLine } from "./status-line.ts";
import { tins } from "./supply-crates.ts";
import { type Drops, supplyDrops } from "./supply-drops.ts";
import { zombieCrowd } from "./zombie-crowd.ts";
import { zombieHits } from "./zombie-hits.ts";
import { zombieMinds } from "./zombie-minds.ts";
import { address, quietly, readRow, type Setting } from "./zombie-row.ts";

const settingOf = async (stage: Parameters<Module["start"]>[0], row: Parameters<Module["start"]>[1]) => {
  const read = readRow(row),
    crowd = stage.crowd(),
    sounds = noise();
  await Promise.all([crowd.learn("undead-4"), crowd.learn("undead-5")]);
  return { stage, crowd, sounds, ...read } satisfies Setting;
};

const partsOf = (setting: Setting) => {
  let horde: Horde, armed: Weapon;
  const coming = (): Horde => horde,
    weapon = (): Weapon => armed;
  const { stage, rules } = setting,
    first = quietly && address.get("zombieWave") === "3" ? 2 : 0,
    state = startState(first),
    minds = zombieMinds(state, setting),
    mark = stage.view && marker(stage.view.scene, "#246647", false),
    lies = stage.view && tins(stage.view.scene, rules.stays),
    drops: Drops = supplyDrops(state, { setting, lies, weapon }),
    hit = zombieHits(state, { setting, minds, coming, leaves: drops.leaves });
  armed = playerWeapon({ setting, minds, hit });
  const lobs = grenadeThrows(state, { setting, minds, hit });
  horde = hordeEntries(state, { setting, minds, first });
  return { setting, first, state, minds, mark, lies, coming, weapon, drops, hit, lobs };
};

export const start: Module["start"] = async (stage, row) => {
  const parts = partsOf(await settingOf(stage, row)),
    { setting, state, drops, lobs } = parts,
    wound = playerBites(state, parts),
    end = roundEnd(state, setting);
  zombieCrowd(state, { ...parts, keeps: end.keeps, wound });
  const lineOf = statusLine(state, parts),
    board = roundBoard(state, { ...parts, lineOf }),
    phases = framePhases(state, parts),
    frame = startFrame();
  return {
    step: (dt, ready) => {
      beginFrame(frame, state, setting, dt, ready);
      phases.shoots(frame);
      phases.shoves(frame);
      drops.restocks(frame.t, frame.up);
      lobs?.step(dt);
      drops.picks(frame.t, frame.you);
      drops.reaches(frame.t, frame.you);
      phases.guides(frame);
      phases.groans(frame);
      heals(state, setting, frame.t, end.finish);
      board(frame.t);
    },
    eyes: eyesOf(state, setting),
    stop: roundLeaving(state, parts),
  };
};
