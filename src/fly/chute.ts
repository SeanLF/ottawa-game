import { z } from "zod";
import { G, wrap } from "../player/move.ts";
import type { Fly } from "./flight.ts";
import raw from "./chute.json" with { type: "json" };

const much = z.number().positive();
/** Metres, seconds and radians. `fall`: how fast he falls flat, head down and with his chest up. `opens`: `high` is where a fall is long enough for a chute, `least` how high he must be to jump out. `glide`: `lifts` turns the speed he brakes away into lift, and below `soft` he stays on his feet. */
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

/** A long fall, and the parachute that ends it. `pitch` from -1, chest up or brakes pulled, to 1, head down. */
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
/** Everybody but a witch has one with him, and in the 1890s only who went up with the balloon. */
export const packed = (fly: Fly, old: boolean): boolean => fly !== "broom" && (!old || fly === "balloon");
/** From these he can jump out. */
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
/** Time to say which key it is. */
export const warns = (d: Drop, over: number): boolean =>
  d.act === "falls" && d.vz < 0 && (over < opens.near || over < -d.vz * opens.warns);
export const softly = (sank: number): boolean => sank < glide.soft;
/** How far the canopy is open, from 0 to 1. */
export const spread = (d: Drop): number =>
  d.act === "falls" ? 0 : d.act === "glides" ? 1 : Math.min(1, d.t / opens.lasts);

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const falling = (d: Drop, { ahead, side, look }: Pull, dt: number): Drop => {
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    pitch = mix(d.pitch, ahead, share(3)),
    bank = mix(d.bank, side * fall.bank, share(4)),
    top = pitch > 0 ? mix(fall.flat, fall.down, pitch) : mix(fall.flat, fall.up, -pitch);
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
/** The next moment. Braking turns speed into lift, so a pull just before the ground sets him down softly, and one held too long does not. */
export const next = (d: Drop, pull: Pull, dt: number): Drop => {
  if (d.act === "falls") return falling(d, pull, dt);
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    { ahead, side } = pull,
    t = d.t + dt,
    opening = d.act === "opens",
    bank = mix(d.bank, side * glide.bank, share(3)),
    turn = (bank / glide.bank) * glide.turn,
    face = wrap(d.face - turn * dt),
    c = Math.cos(face),
    s = Math.sin(face);
  const fast = d.vx * c + d.vy * s,
    aside = (d.vy * c - d.vx * s) * (1 - share(opening ? opens.pulls : 2)),
    pitch = mix(d.pitch, opening ? 0 : ahead, share(6)),
    to = opening ? glide.ahead : ahead > 0 ? mix(glide.ahead, glide.fast, ahead) : mix(glide.ahead, glide.slow, -ahead),
    now = mix(fast, to, share(opening ? opens.pulls : glide.eases));
  const sinks =
      (ahead > 0 ? mix(glide.sink, glide.steep, ahead) : mix(glide.sink, glide.stall, -ahead)) +
      (Math.abs(turn) / glide.turn) * glide.dips,
    lift = opening || !dt ? 0 : Math.max(0, (fast - now) / dt) * glide.lifts;
  return {
    act: opening && t < opens.lasts ? "opens" : "glides",
    t: opening && t >= opens.lasts ? 0 : t,
    vx: c * now - s * aside,
    vy: s * now + c * aside,
    vz: mix(d.vz, -Math.max(glide.least, sinks - lift), share(opening ? opens.pulls : 7)),
    face,
    bank,
    pitch,
  };
};
/** Where he has come down, for whoever keeps count: high is the roof under him in metres. */
export const spot = ({ high, ice, lawn }: { high: number; ice: boolean; lawn: boolean }): string =>
  high > 30 ? "tower" : high > 0 ? "roof" : ice ? "canal ice" : lawn ? "hill lawn" : "ground";
