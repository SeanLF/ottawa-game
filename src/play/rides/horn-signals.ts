import * as THREE from "three";
import { beaconsOf } from "../../base/contracts/vehicles.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";
import type { Folk } from "../../life/people/person.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { DEEP, LAMPS } from "../../place/nature/water/police-boat-model.ts";
import { lampsOf } from "../../place/street/street-life/rescue.ts";
import { type Signals, signals } from "../../place/street/street-life/vehicle-lights.ts";
import { workModel, works } from "../../place/street/street-life/works.ts";
import { taken } from "../player/current-vehicle.ts";
import {
  ahead,
  boards,
  calls,
  complains,
  guided,
  numbers,
  type Press,
  pressed,
  signed,
  sirens,
} from "../player/horn-and-siren.ts";
import { stopsign } from "./stop-arm.ts";

const YIELDS = 0.3;
interface Site {
  scene: THREE.Scene;
  pose: () => {
    x: number;
    y: number;
    z: number;
    face: number;
    speed: number;
    ride: string | null;
  };
  gong: () => (() => void) | null;
  boat: () => { model: string; x: number; y: number; z: number; face: number } | null;
  crowd: () => Folk | null;
  street: () => Traffic | null;
  load: () => { says: string; goes: () => void } | null;
}
export const signal = {
  says: "",
  siren: false,
  wails: false,
  halts: 0,
  since: 0,
};
export const calling = (site: Site) => {
  const { say, wants, runs } = recorded(sounds()),
    sings = { "siren wail": runs("siren wail"), "siren yelp": runs("siren yelp") },
    place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    whole = new THREE.Vector3(1, 1, 1),
    spot = new THREE.Vector3();
  let press: Press = null,
    had: number[] = [],
    wails = false,
    wailed = -99,
    yielded = -99,
    lights: Signals | null = null,
    said = 0,
    lit = false,
    stood = 0,
    before = 0,
    out2 = false,
    sign: ReturnType<typeof stopsign> | null = null;
  const model = (): string | null => site.boat()?.model ?? taken.now?.model ?? null;
  const reaches = (carries: number, urges = true): void => {
    const from = site.pose(),
      t = uni.uT.value,
      far = carries + from.speed * numbers.steps,
      street = site.street(),
      dx = Math.cos(from.face),
      dy = Math.sin(from.face);
    for (const p of site.crowd()?.people ?? [])
      if (ahead(from, p, far)) p.shy = { x: from.x, y: from.y, dx, dy, left: 2.2 };
    for (const r of street?.rides ?? []) {
      if (r.team && Math.hypot(r.x - from.x, r.y - from.y) < numbers.shies && r.nerve.does === "rides") {
        r.nerve = { ...r.nerve, does: "starts", since: t, heard: t, x: from.x, y: from.y, mild: true };
        say("whinny", { left: 0, far: Math.hypot(r.x - from.x, r.y - from.y) }, { after: 0.35 });
      }
      if (urges && r.fleet === "cars" && !r.team && r.dx * dx + r.dy * dy > 0.5 && ahead(from, r, far, numbers.aside))
        r.urged = t + numbers.urges;
    }
  };
  const hornOf = (ride: string): (typeof calls)[string] | undefined =>
    workModel(ride) ? { ...calls.truck, rate: works.models[ride].horn } : calls[ride];
  const calls2 = (ride: string, long: boolean): void => {
    const row = hornOf(ride),
      t = uni.uT.value;
    if (!row) return;
    const clip = long ? (row.long ?? row.sound) : row.sound;
    if (clip) say(clip, undefined, { rate: row.rate });
    if (row.says) {
      note({ symbol: "", says: row.says[said % row.says.length] }, numbers.shows);
      said += 1;
    }
    reaches(row.carries);
    const { had: kept, now } = complains(had, t);
    had = kept;
    happen("honked", ride, row.carries);
    if (now) happen("honked", "too much", row.carries);
  };
  const flashes = (on: boolean): void => {
    if (!on && !lit) return;
    lights ??= signals(site.scene);
    lights.begin();
    const boat = site.boat(),
      { x, y, z, face } = boat ?? site.pose();
    if (on)
      lights.siren(
        place.compose(
          spot.set(x, z - (boat ? DEEP : 0), -y),
          turn.setFromAxisAngle(up, face + (boat ? 0 : Math.PI / 2)),
          whole,
        ),
        boat ? LAMPS : lampsOf(model() ?? ""),
      );
    lights.end();
    lit = on;
  };
  const boarded = (dt: number, on: boolean): void => {
    const board = on ? boards[model() ?? ""] : undefined;
    if (!board && !sign) return;
    sign ??= stopsign(site.scene);
    const { x, y, z, face, speed } = site.pose();
    if (!board || Math.abs(speed) > board.still) out2 = false;
    signal.halts = board && out2 ? board.halts : 0;
    place.compose(spot.set(x, z, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), whole);
    sign(dt, board ? place : null, model() ?? "", out2);
    if (!board) return;
    lights ??= signals(site.scene);
    lights.begin();
    const lamps = beaconsOf(model() ?? "");
    if (out2 && lamps) lights.warns(place, lamps);
    lights.end();
  };
  return {
    siren: (): boolean => wails,
    step: (out: boolean): void => {
      const boat = site.boat(),
        ride = boat?.model ?? world.get().ride,
        gong = site.gong(),
        t = uni.uT.value,
        on = out && (ride !== "walk" || gong !== null) && me.lift < 2;
      input.layer("riding", on);
      const { now, does } = pressed(press, on && input.hold("signal") > 0.3, t);
      press = now;
      const horn = hornOf(ride);
      if (on && ride !== "walk" && horn?.sound) wants(horn.sound);
      const own = sirens[model() ?? ""],
        police = on && own !== undefined,
        board = on ? boards[model() ?? ""] : undefined,
        load = on && ride !== "walk" && !police && !board ? site.load() : null,
        says = !on
          ? ""
          : load
            ? load.says
            : board
              ? signed(horn?.act ?? "", out2)
              : guided(ride === "walk" ? "Bell" : (horn?.act ?? ""), police, wails);
      if (!says !== !signal.says) signal.since = t;
      Object.assign(signal, { says, siren: police || board !== undefined || load !== null, wails });
      if (does && gong && ride === "walk") gong();
      else if (does === "long" && police) wails = !wails;
      else if (does === "long" && board) {
        if (Math.abs(site.pose().speed) > board.still) note({ symbol: "", says: "Stop the bus first" }, numbers.shows);
        else out2 = !out2;
      } else if (does === "long" && load) load.goes();
      else if (does && on) calls2(ride, does === "long");
      if (!police) wails = false;
      for (const [name, sing] of Object.entries(sings)) sing(wails && own?.sound === name ? 1 : 0);
      if (wails && t - wailed > own.each) {
        wailed = t;
        reaches(calls.car.carries, false);
      }
      const { x, y, face, speed } = site.pose();
      stood = wails && Math.abs(speed) < 1 ? stood + Math.max(0, t - before) : 0;
      boarded(Math.max(0, Math.min(0.1, t - before)), on);
      before = t;
      if (wails && !boat && t - yielded > YIELDS) {
        yielded = t;
        site.street()?.yields({ x, y, dx: Math.cos(face), dy: Math.sin(face), all: true }, stood);
      }
      if (!wails) wailed = -99;
      flashes(wails);
    },
  };
};
