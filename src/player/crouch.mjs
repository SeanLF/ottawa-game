import { existsSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { onto } from "../games/zombies/onto.mjs";
import { library } from "../games/zombies/recorded.mjs";
import { bodyOf, half, keptOf } from "../people/body.mjs";
import { MINE } from "../people/mine.ts";
import takes from "./crouch-takes.json" with { type: "json" };

/** A recorded crouch, a walk in it and a slide put on his body, for croucher.ts. Run: node src/player/crouch.mjs <folder of the models> <folder of the recordings> */
const [out, from] = process.argv.slice(2), NAME = "me-crouch-1", FPS = 30;
for (const file of [`${NAME}.json`, `${NAME}.bones`]) if (existsSync(`${out}/${file}`)) throw new Error(`${file} is there already and the page may read it: choose a new name here and in self.ts`);
const body = bodyOf(MINE.person), of = (name) => body.names.indexOf(name), read = library(from), kept = keptOf(body.names).map(of), names = kept.map((b) => body.names[b]), above = kept.map((b) => { let up = body.parents[b]; while (up >= 0 && !kept.includes(up)) up = body.parents[up]; return kept.indexOf(up); }), rest = kept.map((b) => body.rest[b]), feet = ["foot_l", "foot_r"].map((f) => names.indexOf(f)), HEAD = names.indexOf("head");
const chained = (turns, hips) => { const at = []; turns.forEach((_, k) => at.push(above[k] < 0 ? hips.clone() : rest[k].clone().sub(rest[above[k]]).applyQuaternion(turns[above[k]]).add(at[above[k]]))); return { turns, hips, at }; };
const balls = ["l", "r"].map((side) => body.rest[of(`ball_${side}`)].clone().sub(body.rest[of(`foot_${side}`)])), sole = Math.min(...["l", "r"].map((side) => body.rest[of(`ball_${side}`)].y));
const soles = (p) => feet.map((f, k) => balls[k].clone().applyQuaternion(p.turns[f]).add(p.at[f])), put = onto(body), stood = (await read("idle-a")).at(0), middle = stood.foot_l.p.clone().add(stood.foot_r.p).multiplyScalar(0.5).setY(0);
const mixed = (a, b, t) => chained(a.turns.map((q, k) => q.clone().slerp(b.turns[k], t).normalize()), a.hips.clone().lerp(b.hips, t));
/** Longer steps than recorded, about the middle of his feet; and whoever slides sits on the ground and not in it. */
const shaped = (p, { stride, seat = 0 }, mid) => Object.fromEntries(Object.entries(p).map(([n, o]) => [n, { q: o.q, p: /^foot/.test(n) ? o.p.clone().setZ(mid + (o.p.z - mid) * stride) : o.p.clone().add(new Vector3(0, Math.max(0, seat - p.pelvis.p.y), 0)) }]));
/** The recorded one looks at the ground. His neck and head come up until he looks where he goes. */
const LOOKS = 0.1, NECK = names.flatMap((n, k) => (/^neck/.test(n) ? [k] : [])), looking = (p) => { const ahead = new Vector3(0, 0, 1).applyQuaternion(p.turns[HEAD]), up = Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)) + LOOKS, by = (much) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), up * much); return chained(p.turns.map((q, k) => (NECK.includes(k) ? by(0.5 * (NECK.indexOf(k) + 1) / NECK.length).multiply(q) : k === HEAD ? by(1).multiply(q) : q)), p.hips); };
const rows = [], acts = {};
for (const [name, take] of Object.entries(takes)) {
  const { first, last, rows: count, round } = take, own = await read(take.take), all = Array.from({ length: last - first + 1 }, (_, k) => own.at(first + k)), mid = all.reduce((sum, p) => sum + p.foot_l.p.z + p.foot_r.p.z, 0) / all.length / 2;
  const posed = all.map((p) => { const now = put(shaped(p, take, mid), own, middle, 0); return chained(kept.map((b) => now.turn[b].clone().normalize()), now.at[of("pelvis")].clone()); });
  const at = (x) => { const low = Math.min(posed.length - 1, Math.floor(x)); return mixed(posed[low], posed[Math.min(posed.length - 1, low + 1)], x - low); };
  const made = Array.from({ length: count }, (_, k) => { const p = looking(at(k * (last - first) / (round ? count : count - 1))), down = Math.min(...soles(p).map((b) => b.y)) - sole; return chained(p.turns, p.hips.clone().setY(p.hips.y - (round ? down : 0))); });
  const seconds = (last - first) / FPS, z = made.map((p) => soles(p)), passes = round ? z.flatMap((now, k) => { const then = z[(k + 1) % count], f = now[0].y < now[1].y ? 0 : 1; return [(now[f].z - then[f].z) * count / seconds]; }).sort((a, b) => a - b)[Math.floor(count * 0.6)] : 0;
  acts[name] = [rows.length, count, +(count / seconds).toFixed(3), +passes.toFixed(3)];
  rows.push(...made);
  const ys = (k) => [Math.min, Math.max].map((f) => f(...made.map((p) => p.at[k].y)).toFixed(2)).join(" to ");
  console.log(name, acts[name], "hips", ys(0), "head", ys(HEAD), "head ahead", made[0].at[HEAD].z.toFixed(2), "metres a round", (passes * seconds).toFixed(2), "foot down", z.map(([l, r], k) => (l.y <= sole + 0.012 && r.y > sole + 0.012 ? "l" : r.y <= sole + 0.012 && l.y > sole + 0.012 ? "r" : "-")).join(""));
}
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray()]), four = (list) => list.map((v) => +v.toFixed(4));
if (cells.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(`${out}/${NAME}.json`, JSON.stringify({ wide: cells.length / rows.length, acts, bones: names, above, rest: rest.flatMap((p) => four(p.toArray())), balls: balls.map((b) => four(b.toArray())), sole: +sole.toFixed(4) }));
console.log(rows.length, "rows,", cells.length * 2, "bytes, sole", sole.toFixed(3));
