import { guns } from "../zombies/guns.ts";
import * as THREE from "three";
import { z } from "zod";
import type { Module } from "..";
import type { Board } from "../board";
import { lights } from "../../chrome/lights";
import { input } from "../../controls";
import { me, uni } from "../../core";
import { happen } from "../../happens.ts";
import type { Order, Person } from "../../folk";
import { rumble } from "../../player/feel";
import { type Body, struck, type Triple } from "../zombies/gun.ts";
import { puffs } from "./puffs";
import { shooter } from "../zombies/shooter";
import { noise as gunNoise } from "../zombies/noise";
import { balls } from "./balls";
import { type Met, onCar, onPost } from "./field.ts";
import { aimed, type Shot, type Team } from "./flight.ts";
import { goggles } from "./goggles";
import { noise } from "./noise";
import { type Mark, players, type Rules } from "./players";
import { splats } from "./splats";
import { ends } from "./squad.ts";

const amount = z.number().positive(), numbers = z.strictObject({ each: amount.int(), goal: amount.int(), least: amount, starts: amount, near: amount, far: amount, lost: amount, pace: amount, runs: amount, out: amount, safe: amount, hidesLeast: amount, hidesMost: amount, aimsLeast: amount, aimsMost: amount, peeks: amount.int(), settles: amount, everyLeast: amount, everyMost: amount, miss: amount, speed: amount, rounds: amount.int(), every: amount, reloads: amount, helps: amount, reaches: amount, waits: amount });
const TEAMS = ["Blue", "Orange"] as const, TONES = [0x1677d2, 0xf2641a] as const, DOTS = ["#1677d2", "#f2641a"] as const, HELLO = 9, MOVED = 1.6, ASIDE = 3.2, AGAIN = 9, SMALL = 0.82, POSTS = 2.5, HINT = { mouse: "The left mouse button fires.", touch: "Tap to fire.", pad: "{fire} fires." } as const;
interface Fun { act: string; since: number; from: { x: number; y: number }; lasts: number }
interface Passer extends Body { p: Person }
export const start: Module["start"] = async (stage, row) => {
  const n = numbers.parse(row.numbers), rules: Rules = { each: n.each, starts: n.starts, band: [n.near, n.far], lost: n.lost, pace: n.pace, runs: n.runs, out: n.out, safe: n.safe, hides: [n.hidesLeast, n.hidesMost], aims: [n.aimsLeast, n.aimsMost], peeks: n.peeks, settles: n.settles, every: [n.everyLeast, n.everyMost], miss: n.miss, speed: n.speed, tones: TONES };
  if (!stage.view) throw new Error("paintball needs a picture");
  const { view } = stage, { scene, camera } = view, crowd = stage.crowd(), sounds = noise(), all = await players(stage, scene, rules), paint = splats(scene, TONES), air = balls(scene, TONES, rules.speed), mist = puffs(scene), glass = goggles(scene, paint.map), fun = new Map<Person, Fun>(), muzzle = new THREE.Vector3(), from3 = new THREE.Vector3(), way3 = new THREE.Vector3(), tint = new THREE.Color();
  const score = [0, 0], got = { hits: 0, hurts: 0 };
  let out = -99, over = "", won: Team | null = null, begun = -1, told = "", stopped = false;
  const heard = (x: number, y: number): { left: number; far: number } => ({ left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look), far: Math.hypot(x - me.x, y - me.y) });
  const spray = (x: number, y: number, height: number, team: Team, many: number, wide: number): void => { tint.set(TONES[team]); mist.burst(x, y, height, [tint.r, tint.g, tint.b], many, wide); };
  const amuse = (x: number, y: number, room: number): void => {
    const t = uni.uT.value;
    for (const p of crowd.people) {
      if (Math.abs(p.x - x) > room || Math.abs(p.y - y) > room || all.is(p) || crowd.parts.get(p)?.lead || crowd.parts.get(p)?.shown === "pram") continue;
      const was = fun.get(p);
      if (was && t - was.since < AGAIN) continue;
      const small = crowd.child(p), cross = !small && p.own % 3 === 0;
      fun.set(p, { act: small ? "paint-cheer" : cross ? "fist" : "paint-laugh", since: t, from: { x, y }, lasts: 1.4 + (p.own % 7) * 0.12 });
      const high = crowd.nameOf(p).startsWith("Female");
      if (cross) sounds.hey(heard(p.x, p.y), high); else if (!small) sounds.laugh(heard(p.x, p.y), high);
    }
  };
  const point = (team: Team): void => { if (won !== null) return; score[team] += 1; const end = ends(score, n.goal); if (!end) return; won = team; if (end === "won" && got.hits) happen("over", "paintball won", Math.floor(uni.uT.value - begun)); over = `${TEAMS[team]} wins ${score[team]} to ${score[1 - team]}.`; sounds.cheers({ left: 0, far: 4 }); };
  const mine = (): boolean => uni.uT.value - out < n.out;
  const gun = await shooter<Mark>(view, { ...guns.pistol, id: "pistol", rounds: n.rounds, every: n.every, reloads: n.reloads, helps: n.helps, reaches: n.reaches }, { ...gunNoise(), shot: () => sounds.pop(), empty: sounds.empty, load: sounds.load }, () => {}, () => [], (from, way, reach) => {
    gun.own.muzzle(muzzle);
    const own: Triple = [muzzle.x, -muzzle.z, muzzle.y], far = Math.min(reach, n.reaches), to = aimed(own, [from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far], rules.speed);
    if (to) air.send(own, to, 0, -1);
  });
  await view.warm([...paint.all, ...air.all, ...mist.all, ...glass.all, ...all.all]);
  const meets = (from: Triple, way: Triple, far: number, shot: Shot): boolean => {
    const foes = all.marks(shot.team ? 0 : 1), you = shot.team === 1 && !mine() && uni.uT.value - out > n.out + n.safe ? stage.player() : null, t = uni.uT.value;
    let reach = far, met: Met | null = null, does: (() => void) | null = null;
    const body = struck(from, way, foes, reach), wide = shot.team ? 0.4 : 0.55;
    if (body) { reach = body.far; does = () => { const b = body.body.who; all.hit(b, way); if (shot.who === -1) { got.hits += 1; rumble("shot", 0.4, 0.3, 60); } point(shot.team); }; }
    const self = you && !over && struck(from, way, [{ x: you.x, y: you.y, z: stage.ground(you.x, you.y), face: me.look, size: 1.08, lean: 0 }], reach);
    if (self) { reach = self.far; does = () => { out = t; got.hurts += 1; glass.hit(TONES[1]); sounds.ouch(); rumble("bite", 0.8, 0.6, 180); point(1); }; }
    const passers: Passer[] = crowd.people.filter((p) => Math.abs(p.x - from[0]) < 4 && Math.abs(p.y - from[1]) < 4 && !all.is(p) && !crowd.child(p) && !crowd.spared(p) && crowd.parts.get(p)?.shown !== "pram").map((p) => ({ x: p.x, y: p.y, z: p.z, face: p.face, size: p.size, lean: 0.03, p })), passer = struck(from, way, passers, reach);
    if (passer) { reach = passer.far; does = () => { fun.delete(passer.body.p); }; }
    const street = stage.street();
    let ride: Parameters<typeof paint.lands>[6];
    if (street) for (const r of street.rides) if (Math.abs(r.x - from[0]) < 12 && Math.abs(r.y - from[1]) < 12) { const hit = onCar(from, way, reach, r); if (hit) { reach = hit.far; met = hit; ride = r; does = null; } }
    for (const p of stage.posts(from[0], from[1], POSTS)) { const hit = onPost(from, way, reach, p, stage.ground(p.x, p.y)); if (hit) { reach = hit.far; met = hit; ride = undefined; does = null; } }
    const wall = view.ray(from3.set(from[0], from[2], -from[1]), way3.set(way[0], way[2], -way[1]), reach);
    if (wall) { ride = undefined; does = null; met = null; reach = Math.min(reach, Math.max(0, wall.far)); paint.lands(wall.x, wall.y, wall.z, wall.normal, shot.team, wide); }
    if (!wall && !met && !does) return false;
    const x = from[0] + way[0] * reach, y = from[1] + way[1] * reach, height = from[2] + way[2] * reach;
    does?.();
    if (met) paint.lands(x, y, height, [met.normal[0], met.normal[2], -met.normal[1]], shot.team, ride ? wide * 0.8 : wide * 0.6, ride);
    spray(x, y, height, shot.team, does ? 12 : 6, does ? 0.34 : 0.2);
    sounds.splat(heard(x, y));
    amuse(x, y, does ? 5 : 3);
    return true;
  };
  const of = (p: Person): Order | null => {
    const own = all.order(p, won);
    if (own) return own;
    const part = crowd.parts.get(p), f = fun.get(p) ?? (part?.lead && fun.get(part.lead)), age = f ? uni.uT.value - f.since : 99;
    if (!f || age > f.lasts + ASIDE) return null;
    if (age < f.lasts) return { act: crowd.child(p) ? "paint-cheer" : f.act, since: f.since };
    return part?.lead ? null : { act: "walk", pace: MOVED, from: f.from };
  };
  crowd.rule({ least: n.least, of, begin: (_, dt) => { const you = stage.player(), here = you && !over ? { x: you.x, y: you.y, z: stage.ground(you.x, you.y) } : null; all.begin(dt, mine() ? null : here, begun >= 0 && uni.uT.value - begun > n.waits && !over, (from, way, b) => { air.send(from, way, b.team, 0); sounds.pop(heard(b.p.x, b.p.y)); }); }, placed: () => { all.placed(paint); } });
  const lineOf = (t: number): string => over || (mine() ? `You are hit. Back in ${Math.max(1, Math.ceil(n.out - (t - out)))}.` : begun >= 0 && t - begun < HELLO ? `You are on the blue team. First to ${n.goal} hits wins. ${HINT[input.device()]}` : "");
  return {
    step: (dt, ready) => {
      const t = uni.uT.value, you = stage.player();
      if (begun < 0 && ready && you) begun = t;
      gun.step(dt, ready && !over && !!you && !you.rides && !mine(), all.marks(1));
      air.step(dt, meets);
      const rides = stage.street()?.rides;
      paint.drive((r) => !!rides?.includes(r as (typeof rides)[number]));
      mist.step();
      glass.step(camera);
      lights.now = all.list().filter((b) => b.mind.does !== "out").map((b) => ({ x: b.p.x, y: b.p.y, tone: DOTS[b.team] }));
      const { up, aim, rounds } = gun.state(), now: Board = { counts: [{ says: "Paint", value: rounds }, { says: TEAMS[0], value: score[0], tone: DOTS[0] }, { says: TEAMS[1], value: score[1], tone: DOTS[1] }], sight: up ? (aim > 0.5 ? "aim" : "hip") : "off", hits: got.hits, hurts: got.hurts, line: lineOf(t), again: over !== "" }, key = JSON.stringify(now);
      if (key !== told) { told = key; stage.board(now); }
    },
    stop: () => { if (stopped) return; stopped = true; lights.now = []; crowd.rule(null); gun.stow(); all.stow(); air.stow(); mist.stow(); glass.stow(); paint.stow(); sounds.stop(); },
  };
};
