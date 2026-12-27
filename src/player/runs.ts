// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { onto } from "../games/zombies/onto.ts";
import { facing, library, yaw } from "../games/zombies/recorded.ts";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { MINE } from "../people/mine.ts";
import { MOVES as NAME } from "./gait.ts";

/** Gives him two faster runs after the rows he has: a recorded sprint, and one half way between that and his jog, both in step with the jog. After them come two recorded turns on the spot, and how far his hips are round in each picture. Run: node src/player/runs.ts <folder of the models> <folder of the sprint> <folder of the turns> */
const [out, from, spots] = process.argv.slice(2),
  TAKE = "sprint",
  ROWS = 24;
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name in gait.ts`);
const body = bodyOf(MINE.person),
  of = (name) => body.names.indexOf(name),
  kept = keptOf(body.names).map(of),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  }),
  rest = kept.map((b) => body.rest[b]),
  feet = ["foot_l", "foot_r"].map((f) => names.indexOf(f)),
  n = kept.length;
const about = JSON.parse(readFileSync(`${out}/me.json`, "utf8")),
  raw = readFileSync(`${out}/me.bones`),
  cells = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
if (about.bones !== n) throw new Error(`${about.bones} bones in me.json, ${n} here`);
const chained = (turns, hips) => {
  const at = [];
  turns.forEach((_, k) =>
    at.push(
      above[k] < 0
        ? hips.clone()
        : rest[k].clone().sub(rest[above[k]]).applyQuaternion(turns[above[k]]).add(at[above[k]]),
    ),
  );
  return { turns, hips, at };
};
const [first, count, fps, own] = about.acts.run;
const row = (k) => {
  const m = new Matrix4(),
    all = names.map((_, b) => {
      const o = ((first + (k % count)) * n + b) * 12,
        e = Array.from(cells.subarray(o, o + 12), DataUtils.fromHalfFloat);
      return m.clone().set(...e, 0, 0, 0, 1);
    });
  return {
    turns: all.map((e) => new Quaternion().setFromRotationMatrix(e).normalize()),
    hips: rest[0].clone().applyMatrix4(all[0]),
  };
};
const mixed = (a, b, t) => ({
  turns: a.turns.map((q, k) => q.clone().slerp(b.turns[k], t).normalize()),
  hips: a.hips.clone().lerp(b.hips, t),
});
const round = (pose, all) => (share) => {
  const x = (((share % 1) + 1) % 1) * all,
    low = Math.floor(x);
  return chained(...Object.values(mixed(pose(low), pose((low + 1) % all), x - low)));
};
const jog = round(row, count);
const read = library(from),
  take = await read(TAKE),
  put = onto(body),
  frames = take.frames - 1,
  straight = yaw(-facing(take.at(0))),
  stood = (await read("idle-a")).at(0),
  middle = stood.foot_l.p
    .clone()
    .add(stood.foot_r.p)
    .multiplyScalar(0.5)
    .setY(0)
    .applyQuaternion(yaw(-facing(stood)));
const taken = Array.from({ length: frames + 1 }, (_, k) => {
  const p = Object.fromEntries(
      Object.entries(take.at(k)).map(([b, o]) => [
        b,
        { p: o.p.clone().applyQuaternion(straight), q: straight.clone().multiply(o.q) },
      ]),
    ),
    now = put(p, take, middle, 0);
  return { turns: kept.map((b) => now.turn[b].clone().normalize()), hips: now.at[of("pelvis")].clone() };
});
/** The last picture is not quite the first one again, so the difference is spread over the whole round. */
const last = taken[frames],
  off = taken[0].turns.map((q, b) => q.clone().multiply(last.turns[b].clone().invert())),
  drift = taken[0].hips.clone().sub(last.hips),
  closed = taken.slice(0, frames).map(({ turns, hips }, k) => ({
    turns: turns.map((q, b) => new Quaternion().slerp(off[b], k / frames).multiply(q)),
    hips: hips.clone().addScaledVector(drift, k / frames),
  }));
const sprint = round((k) => closed[k], frames),
  apart = (p) => p.at[feet[0]].z - p.at[feet[1]].z,
  SHARES = Array.from({ length: 96 }, (_, k) => k / 96);
const alike = (shift) => {
  const a = SHARES.map((s) => apart(jog(s))),
    b = SHARES.map((s) => apart(sprint(s + shift)));
  return a.reduce((sum, v, k) => sum + v * b[k], 0) / Math.hypot(...a) / Math.hypot(...b);
};
const shift = SHARES.reduce((best, s) => (alike(s) > alike(best) ? s : best));
/** How fast the ground goes by under the ball of the foot that stands, in metres for a round. The ankle would tell too little: it rolls over the toes. */
const balls = ["l", "r"].map((side, f) => {
  const at = body.rest[of(`ball_${side}`)].clone().sub(rest[feet[f]]);
  return (p) => at.clone().applyQuaternion(p.turns[feet[f]]).add(p.at[feet[f]]);
});
/** The ball of the lower foot touches the ground and does not go under it. */
const lowered = (at) => {
  const down = Math.min(...SHARES.flatMap((s) => balls.map((b) => b(at(s)).y)));
  return (s) => {
    const p = at(s);
    return chained(p.turns, p.hips.clone().setY(p.hips.y - down));
  };
};
/** Half of it is its own mirror image half a round later: the runner came down lower on his left foot. */
const twin = names.map((b) => names.indexOf(b.replace(/_([lr])$/, (_, s) => (s === "l" ? "_r" : "_l")))),
  mirrored = ({ turns, hips }) => ({
    turns: twin.map((k) => {
      const { x, y, z, w } = turns[k];
      return new Quaternion(x, -y, -z, w);
    }),
    hips: hips.clone().setX(-hips.x),
  }),
  even = (at) => (s) => {
    const p = mixed(at(s), mirrored(at(s + 0.5)), 0.5);
    return chained(p.turns, p.hips);
  };
/** His chest turns while he leans far ahead, which swung his head a hand to either side. His back bends against it until little is left, and he looks where he runs. */
const HEAD = names.indexOf("head"),
  SPINE = [1, 2, 3, 4, 5].map((k) => names.indexOf(`spine_0${k}`)),
  SWINGS = 0.2,
  over = (k) => {
    let share = SPINE.includes(k) ? (SPINE.indexOf(k) + 1) / SPINE.length : 0;
    for (let up = above[k]; !share && up >= 0; up = above[up]) if (up === SPINE.at(-1)) share = 1;
    return share;
  },
  bends = names.map((_, k) => over(k));
const calmed = (at) => {
  const mean = [HEAD, above[HEAD]].map((k) => [
    k,
    SHARES.reduce(
      (sum, s) => {
        const q = at(s).turns[k],
          side = sum.dot(q) < 0 ? -1 : 1;
        return sum.set(sum.x + q.x * side, sum.y + q.y * side, sum.z + q.z * side, sum.w + q.w * side);
      },
      new Quaternion(0, 0, 0, 0),
    ).normalize(),
  ]);
  return (s) => {
    const p = at(s);
    for (const [k, q] of mean) p.turns[k] = p.turns[k].clone().slerp(q, k === HEAD ? 0.8 : 0.5);
    return chained(p.turns, p.hips);
  };
};
const steady = (at) => (s) => {
  let p = at(s);
  const goal = p.at[0].x + (p.at[HEAD].x - p.at[0].x) * SWINGS;
  for (let turn = 0; turn < 6; turn += 1) {
    const roll = (p.at[HEAD].x - goal) / (p.at[HEAD].y - p.at[0].y),
      { turns, hips } = p;
    p = chained(
      turns.map((q, k) =>
        bends[k] && k !== HEAD
          ? new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll * bends[k]).multiply(q)
          : q,
      ),
      hips,
    );
  }
  return p;
};
const passes = (at) => {
  const D = 1 / 96,
    floor = Math.min(...SHARES.flatMap((s) => balls.map((b) => b(at(s)).y))),
    all = SHARES.flatMap((s) => {
      const p = at(s),
        b = balls[balls[0](p).y < balls[1](p).y ? 0 : 1];
      return b(p).y < floor + 0.02 ? [(b(at(s - D)).z - b(at(s + D)).z) / (2 * D)] : [];
    }).sort((a, b) => a - b);
  return all[Math.floor(all.length * 0.6)];
};
const fast = lowered(steady(calmed(even((s) => sprint(s + shift))))),
  middling = lowered((s) => {
    const p = mixed(jog(s), fast(s), 0.5);
    return chained(p.turns, p.hips);
  });
const scale = (own * count) / fps / passes(jog),
  rows = [],
  acts = { ...about.acts };
for (const [name, at, seconds] of [
  ["swift", middling, 0.72],
  ["sprint", fast, frames / 30],
]) {
  const metres = passes(at) * scale;
  acts[name] = [about.frames + rows.length, ROWS, +(ROWS / seconds).toFixed(3), +(metres / seconds).toFixed(3)];
  for (let k = 0; k < ROWS; k += 1) rows.push(at(k / ROWS));
  console.log(
    name,
    acts[name],
    "metres a round",
    metres.toFixed(2),
    "hips",
    Math.min(...rows.slice(-ROWS).map((p) => p.hips.y)).toFixed(2),
    Math.max(...rows.slice(-ROWS).map((p) => p.hips.y)).toFixed(2),
  );
}
/** A turn: the ground under him turns with his hips, so that a foot that stands stays where it is. `first` and `last` leave out what is only waiting. */
const TURNS = {
    left: { take: "turn-left-90", first: 3, last: 57 },
    right: { take: "turn-right-90", first: 9, last: 60 },
  },
  PICTURES = 25,
  turns = {},
  spot = library(spots),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  heading = (q) => {
    const v = new Vector3(0, 0, 1).applyQuaternion(q);
    return Math.atan2(v.x, v.z);
  };
for (const [name, { take, first: from, last: to }] of Object.entries(TURNS)) {
  const own = await spot(take),
    a = own.at(from),
    z = own.at(to),
    hips = (p) => wrap(facing(p) - facing(a)),
    by = ["l", "r"].reduce((sum, s) => sum + wrap(heading(z[`foot_${s}`].q) - heading(a[`foot_${s}`].q)) / 2, 0),
    mid = (p) => p.foot_l.p.clone().add(p.foot_r.p).multiplyScalar(0.5).setY(0),
    shares = [];
  acts[name] = [about.frames + rows.length, PICTURES, 30, 0];
  for (let k = 0; k < PICTURES; k += 1) {
    const p = own.at(from + ((to - from) * k) / (PICTURES - 1)),
      share = hips(p) / hips(z),
      back = yaw(-facing(a) - by * share),
      on = Object.fromEntries(
        Object.entries(p).map(([b, o]) => [b, { p: o.p.clone().applyQuaternion(back), q: back.clone().multiply(o.q) }]),
      ),
      now = put(on, own, mid(a).lerp(mid(z), share).applyQuaternion(back), 0),
      pose = chained(
        kept.map((b) => now.turn[b].clone().normalize()),
        now.at[of("pelvis")].clone(),
      );
    shares.push(+share.toFixed(4));
    rows.push(chained(pose.turns, pose.hips.clone().setY(pose.hips.y - Math.min(...balls.map((b) => b(pose).y)))));
  }
  turns[name] = shares;
  console.log(name, acts[name], "round by", ((by * 180) / Math.PI).toFixed(0), "shares", shares.join(" "));
}
console.log(
  "jog passes",
  passes(jog).toFixed(2),
  "of",
  ((own * count) / fps).toFixed(2),
  "shift",
  shift.toFixed(3),
  "alike",
  alike(shift).toFixed(3),
  "other foot",
  alike(shift + 0.5).toFixed(3),
);
const written = rows.flatMap(({ turns, at }) =>
  turns.flatMap((q, k) => {
    const e = new Matrix4().makeRotationFromQuaternion(q).elements,
      t = at[k].clone().sub(rest[k].clone().applyQuaternion(q));
    return [e[0], e[4], e[8], t.x, e[1], e[5], e[9], t.y, e[2], e[6], e[10], t.z];
  }),
);
if (written.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
const all = new Uint16Array(about.frames * n * 12 + written.length);
all.set(cells.subarray(0, about.frames * n * 12));
all.set(written.map(half), about.frames * n * 12);
writeFileSync(`${out}/${NAME}.bones`, all);
writeFileSync(`${out}/${NAME}.json`, JSON.stringify({ ...about, frames: about.frames + rows.length, acts, turns }));
console.log(about.frames + rows.length, "rows,", all.byteLength, "bytes");
