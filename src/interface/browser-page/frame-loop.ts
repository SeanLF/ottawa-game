import { input } from "../../base/core/controls.ts";
import type { Frame, Phase } from "../../base/core/frame-phases.ts";
import { still, uni } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { behind } from "../../base/drawing/paused-rendering.ts";
import type { Step as Lack } from "../../base/drawing/probe.ts";
import { behindDoor } from "../../base/sound/mixer-buses.ts";
import { tempo } from "../../play/games/slow-motion.ts";
import * as dusk from "../hud/backdrop-blur.ts";

const PAGES = ["none", "world", "player"];

export const framing = ({
  start,
  working,
  shown,
  run,
  weather,
  out,
  lacks,
  log,
  nerd,
  rested,
  prepare,
}: {
  start: number;
  working: () => boolean;
  shown: () => boolean;
  run: (phase: Phase, frame: Frame, lacks?: (name: string) => boolean) => void;
  weather: () => Pick<Frame, "snow" | "snowing" | "rain" | "open">;
  out: () => boolean;
  lacks: (step: Lack) => boolean;
  log: { begin: () => void; part: (name: string) => void };
  nerd: { begin: () => void; end: () => void };
  rested: () => void;
  prepare: (raw: number, dt: number, now: number, clock: number) => void;
}) => {
  const backdrop = behind();
  let before = 0,
    count = 0,
    ahead = 0,
    clock = 0;
  world.on(() => {
    backdrop.stirs(performance.now());
  });
  const phases = (first: Frame): Frame => {
    run("load", first);
    log.part("load");
    run("sky", first);
    const told = { ...first, ...weather() };
    run("air", told);
    run("move", told);
    log.part("move");
    run("world", told);
    log.part("pointer");
    const seen = { ...told, out: out() };
    run("survey", seen);
    if (!lacks("city")) run("city", seen);
    log.part("city");
    if (!lacks("life")) run("people", seen, (name) => (name === "crowd" || name === "wheels") && lacks(name));
    log.part("people");
    run("gate", seen);
    log.part("gate");
    run("draw", seen);
    log.part("draw");
    return seen;
  };
  return {
    leap: (seconds: number): void => {
      ahead += seconds;
    },
    frame: (now: number): void => {
      const paged = shown() && !PAGES.includes(see("sheet"));
      behindDoor(paged || see("wheel") !== null);
      if (!(paged && dusk.wants()) && backdrop.rests(now, paged, dusk.pictured())) {
        before = now;
        input.read(still);
        rested();
        return;
      }
      const began = performance.now();
      nerd.begin();
      log.begin();
      const raw = now - before,
        runs = tempo.at(now / 1000),
        dt = Math.min(0.05, raw / 1000) * runs,
        calm = Math.min(dt, 0.1);
      before = now;
      count += 1;
      ahead -= (raw / 1000) * (1 - runs);
      uni.uT.value = (now - start) / 1000 + ahead;
      if (working()) {
        prepare(raw, dt, now, clock);
        clock += dt;
        return;
      }
      const seen = phases({
        dt,
        calm,
        now,
        raw,
        paged,
        clock,
        count,
        snow: 0,
        snowing: 0,
        rain: 0,
        open: false,
        out: true,
      });
      nerd.end();
      clock += dt;
      run("after", { ...seen, clock });
      backdrop.took(now, performance.now() - began);
    },
  };
};
