import { wrap } from "../core/angle.ts";
import { MathUtils } from "three";
import { z } from "zod";
import { G } from "../player/move.ts";
import type { Fly } from "./flight.ts";
import raw from "./chute.json" with { type: "json" };

const much = z.number().positive();
const table = z
  .strictObject({
    fall: z.strictObject({
      flat: much,
      down: much,
      up: much,
      drift: much,
      back: much,
      turn: much,
      bank: much,
      looks: much,
    }),
    opens: z.strictObject({ lasts: much, pulls: much, high: much, least: much, warns: much, near: much }),
    glide: z.strictObject({
      sink: much,
      ahead: much,
      fast: much,
      steep: much,
      slow: much,
      stall: much,
      turn: much,
      bank: much,
      dips: much,
      eases: much,
      lifts: much,
      least: much,
      soft: much,
    }),
  })
  .parse(raw);
const { fall } = table;
export const { opens, glide } = table;

export interface Drop {
  act: "falls" | "opens" | "glides";
  t: number;
  vx: number;
  vy: number;
  vz: number;
  face: number;
  bank: number;
  pitch: number;
}
export interface Pull {
  ahead: number;
  side: number;
  look: number;
}
export const packed = (fly: Fly, old: boolean): boolean => fly !== "broom" && (!old || fly === "balloon");
export const jumps = (fly: Fly, old: boolean): boolean => fly !== "arms" && packed(fly, old);
export const dropped = (vx: number, vy: number, vz: number, face: number): Drop => ({
  act: "falls",
  t: 0,
  vx,
  vy,
  vz,
  face,
  bank: 0,
  pitch: 0,
});
export const opened = (d: Drop): Drop => (d.act === "falls" ? { ...d, act: "opens", t: 0 } : d);
export const warns = (d: Drop, over: number): boolean =>
  d.act === "falls" && d.vz < 0 && (over < opens.near || over < -d.vz * opens.warns);
export const softly = (sank: number): boolean => sank < glide.soft;
export const spread = (d: Drop): number =>
  d.act === "falls" ? 0 : d.act === "glides" ? 1 : Math.min(1, d.t / opens.lasts);

const falling = (d: Drop, { ahead, side, look }: Pull, dt: number): Drop => {
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    pitch = MathUtils.lerp(d.pitch, ahead, share(3)),
    bank = MathUtils.lerp(d.bank, side * fall.bank, share(4)),
    top = pitch > 0 ? MathUtils.lerp(fall.flat, fall.down, pitch) : MathUtils.lerp(fall.flat, fall.up, -pitch);
  const face = wrap(d.face + wrap(look - d.face) * share(fall.looks) - side * fall.turn * dt),
    to = pitch * (pitch > 0 ? fall.drift : fall.back),
    ex = d.vx - Math.cos(face) * to,
    ey = d.vy - Math.sin(face) * to,
    slows = share((G / fall.flat ** 2) * Math.hypot(ex, ey) + 0.12);
  return {
    ...d,
    t: d.t + dt,
    vx: d.vx - ex * slows,
    vy: d.vy - ey * slows,
    vz: Math.max(-fall.down, d.vz - (G + (G * d.vz * Math.abs(d.vz)) / top ** 2) * dt),
    face,
    bank,
    pitch,
  };
};
export const next = (d: Drop, pull: Pull, dt: number): Drop => {
  if (d.act === "falls") return falling(d, pull, dt);
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    { ahead, side } = pull,
    t = d.t + dt,
    opening = d.act === "opens",
    bank = MathUtils.lerp(d.bank, side * glide.bank, share(3)),
    turn = (bank / glide.bank) * glide.turn,
    face = wrap(d.face - turn * dt),
    c = Math.cos(face),
    s = Math.sin(face);
  const fast = d.vx * c + d.vy * s,
    aside = (d.vy * c - d.vx * s) * (1 - share(opening ? opens.pulls : 2)),
    pitch = MathUtils.lerp(d.pitch, opening ? 0 : ahead, share(6)),
    to = opening
      ? glide.ahead
      : ahead > 0
        ? MathUtils.lerp(glide.ahead, glide.fast, ahead)
        : MathUtils.lerp(glide.ahead, glide.slow, -ahead),
    now = MathUtils.lerp(fast, to, share(opening ? opens.pulls : glide.eases));
  const sinks =
      (ahead > 0 ? MathUtils.lerp(glide.sink, glide.steep, ahead) : MathUtils.lerp(glide.sink, glide.stall, -ahead)) +
      (Math.abs(turn) / glide.turn) * glide.dips,
    lift = opening || !dt ? 0 : Math.max(0, (fast - now) / dt) * glide.lifts;
  return {
    act: opening && t < opens.lasts ? "opens" : "glides",
    t: opening && t >= opens.lasts ? 0 : t,
    vx: c * now - s * aside,
    vy: s * now + c * aside,
    vz: MathUtils.lerp(d.vz, -Math.max(glide.least, sinks - lift), share(opening ? opens.pulls : 7)),
    face,
    bank,
    pitch,
  };
};
export const spot = ({ high, ice, lawn }: { high: number; ice: boolean; lawn: boolean }): string =>
  high > 30 ? "tower" : high > 0 ? "roof" : ice ? "canal ice" : lawn ? "hill lawn" : "ground";
