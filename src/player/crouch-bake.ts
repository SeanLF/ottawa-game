// @ts-nocheck
import { existsSync, writeFileSync } from "node:fs";
import { Matrix4, Quaternion, Vector3 } from "three";
import { onto } from "../games/zombies/onto.ts";
import { library } from "../games/zombies/recorded.ts";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { MINE } from "../people/mine.ts";
import takes from "./crouch-takes.json" with { type: "json" };

/** A recorded crouch, a walk in it, a slide, and lying and crawling on the ground put on his body, for croucher.ts. Run: node src/player/crouch-bake.ts <folder of the models> <folder of the recordings> */
const [out, from] = process.argv.slice(2),
  NAME = "me-crouch-3",
  FPS = 30;
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name here and in self.ts`);
const body = bodyOf(MINE.person),
  of = (name) => body.names.indexOf(name),
  read = library(from),
  kept = keptOf(body.names).map(of),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  }),
  rest = kept.map((b) => body.rest[b]),
  feet = ["foot_l", "foot_r"].map((f) => names.indexOf(f)),
  HEAD = names.indexOf("head");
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
const balls = ["l", "r"].map((side) => body.rest[of(`ball_${side}`)].clone().sub(body.rest[of(`foot_${side}`)])),
  sole = Math.min(...["l", "r"].map((side) => body.rest[of(`ball_${side}`)].y));
const soles = (p) => feet.map((f, k) => balls[k].clone().applyQuaternion(p.turns[f]).add(p.at[f])),
  put = onto(body),
  stood = (await read("idle-a")).at(0),
  middle = stood.foot_l.p.clone().add(stood.foot_r.p).multiplyScalar(0.5).setY(0);
const mixed = (a, b, t) =>
  chained(
    a.turns.map((q, k) => q.clone().slerp(b.turns[k], t).normalize()),
    a.hips.clone().lerp(b.hips, t),
  );
/** Longer steps than recorded, about the middle of his feet; and whoever slides sits on the ground and not in it. */
const shaped = (p, { stride, seat = 0 }, mid) =>
  Object.fromEntries(
    Object.entries(p).map(([n, o]) => [
      n,
      {
        q: o.q,
        p: /^foot/.test(n)
          ? o.p.clone().setZ(mid + (o.p.z - mid) * stride)
          : o.p.clone().add(new Vector3(0, Math.max(0, seat - p.pelvis.p.y), 0)),
      },
    ]),
  );
/** The recorded one looks at the ground. His neck and head come up until he looks where he goes. */
const LOOKS = 0.1,
  NECK = names.flatMap((n, k) => (/^neck/.test(n) ? [k] : [])),
  looking = (p, looks = LOOKS) => {
    const ahead = new Vector3(0, 0, 1).applyQuaternion(p.turns[HEAD]),
      up = Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)) + looks,
      by = (much) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), up * much);
    return chained(
      p.turns.map((q, k) =>
        NECK.includes(k)
          ? by((0.5 * (NECK.indexOf(k) + 1)) / NECK.length).multiply(q)
          : k === HEAD
            ? by(1).multiply(q)
            : q,
      ),
      p.hips,
    );
  };
/** What of him can lie on the ground, and how thick he is there. */
const TOUCHES = [
    ["ball_l", 0],
    ["ball_r", 0],
    ["calf_l", 0.055],
    ["calf_r", 0.055],
    ["lowerarm_l", 0.04],
    ["lowerarm_r", 0.04],
    ["hand_l", 0.025],
    ["hand_r", 0.025],
    ["pelvis", 0.11],
  ].map(([n, thick]) =>
    n.startsWith("ball")
      ? { n, bone: feet[n.endsWith("l") ? 0 : 1], off: balls[n.endsWith("l") ? 0 : 1], thick: sole }
      : { n, bone: names.indexOf(n), off: new Vector3(), thick },
  ),
  over = (p) =>
    TOUCHES.map(({ bone, off, thick }) => off.clone().applyQuaternion(p.turns[bone]).add(p.at[bone]).y - thick);
/** How far his hips lie behind the point that the game moves, so that neither his head nor his feet go far through a wall. */
const BEHIND = 0.42,
  /** How high his ankles are when his toes lie on the ground. */ TOES = 0.075,
  RISES = /^(low|mid|chest|neck|head|clavicle|upperarm)/,
  LEFT = new Vector3(1, 0, 0);
/** His chest comes up off the ground, and his hands and elbows stay where they lie. */
const propped = (p, by) => {
  const q = new Quaternion().setFromAxisAngle(LEFT, -by),
    out = Object.fromEntries(
      Object.entries(p).map(([n, o]) => [
        n,
        RISES.test(n)
          ? { p: o.p.clone().sub(p.pelvis.p).applyQuaternion(q).add(p.pelvis.p), q: q.clone().multiply(o.q) }
          : { p: o.p.clone(), q: o.q.clone() },
      ]),
    );
  for (const s of ["l", "r"]) {
    out[`foot_${s}`].p.y = Math.min(out[`foot_${s}`].p.y, TOES);
    const a = p[`upperarm_${s}`].p.distanceTo(p[`lowerarm_${s}`].p),
      b = p[`lowerarm_${s}`].p.distanceTo(p[`hand_${s}`].p),
      from = out[`upperarm_${s}`].p,
      to = out[`hand_${s}`].p,
      way = to.clone().sub(from),
      far = Math.min(way.length(), (a + b) * 0.995),
      pole = p[`lowerarm_${s}`].p.clone().sub(from),
      along = (a * a + far * far - b * b) / (2 * far);
    way.normalize();
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    out[`lowerarm_${s}`].p
      .copy(from)
      .addScaledVector(way, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    to.copy(from).addScaledVector(way, far);
  }
  return out;
};
/** The recorded one hangs over his knees with his arms down, like an ape. His back comes up by `up`, and his hands come before his chest, ready, with a little of their own swing left. */
const SWINGS = 0.18,
  ready = (p, { up, hands: [side, down, ahead] }) => {
    const q = new Quaternion().setFromAxisAngle(LEFT, -up),
      out = Object.fromEntries(
        Object.entries(p).map(([n, o]) => [
          n,
          /^(low|mid|chest|neck|head|clavicle|upperarm|lowerarm|hand)/.test(n)
            ? { p: o.p.clone().sub(p.pelvis.p).applyQuaternion(q).add(p.pelvis.p), q: q.clone().multiply(o.q) }
            : { p: o.p.clone(), q: o.q.clone() },
        ]),
      );
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const [from, elbow, hand] = ["upperarm", "lowerarm", "hand"].map((n) => out[`${n}_${s}`].p),
        a = from.distanceTo(elbow),
        b = elbow.distanceTo(hand),
        to = from
          .clone()
          .add(new Vector3(sign * side, -down, ahead + (s === "l" ? 0.05 : 0)))
          .lerp(hand, SWINGS),
        way = to.clone().sub(from),
        far = Math.min(way.length(), (a + b) * 0.99),
        pole = new Vector3(sign * 0.55, -1, -0.35),
        along = (a * a + far * far - b * b) / (2 * far);
      way.normalize();
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      elbow
        .copy(from)
        .addScaledVector(way, along)
        .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
      hand.copy(from).addScaledVector(way, far);
      /** Thumbs up, palms towards each other, the fingers go on where the forearm points. */
      const fore = hand.clone().sub(elbow).normalize(),
        thumb = new Vector3(-sign * 0.35, 1, 0);
      thumb.addScaledVector(fore, -thumb.dot(fore)).normalize();
      const x = fore.multiplyScalar(sign);
      out[`hand_${s}`].q = new Quaternion().setFromRotationMatrix(
        new Matrix4().makeBasis(x, thumb.clone().cross(x), thumb),
      );
    }
    return out;
  };
const rows = [],
  acts = {};
for (const [name, take] of Object.entries(takes)) {
  const { first, last, rows: count, round, flat } = take,
    own = await read(take.take),
    all = Array.from({ length: last - first + 1 }, (_, k) => own.at(first + k)),
    mid = all.reduce((sum, p) => sum + p.foot_l.p.z + p.foot_r.p.z, 0) / all.length / 2;
  /** On his belly he goes forward in two pushes a round. The even part of that is his pace in the game, and the rest of it stays in his hips. */
  const goes = flat ? all.at(-1).pelvis.p.z - all[0].pelvis.p.z : 0,
    hip = all.reduce((sum, p, k) => sum + p.pelvis.p.z - (goes * k) / (all.length - 1), 0) / all.length;
  const posed = all.map((p, k) => {
    const now = flat
      ? put(propped(p, flat.props), own, new Vector3(0, 0, hip + BEHIND + (goes * k) / (all.length - 1)), 0)
      : put(take.up ? ready(shaped(p, take, mid), take) : shaped(p, take, mid), own, middle, 0);
    return chained(
      kept.map((b) => now.turn[b].clone().normalize()),
      now.at[of("pelvis")].clone(),
    );
  });
  const at = (x) => {
    const low = Math.min(posed.length - 1, Math.floor(x));
    return mixed(posed[low], posed[Math.min(posed.length - 1, low + 1)], x - low);
  };
  const made = Array.from({ length: count }, (_, k) => {
    const p = looking(at((k * (last - first)) / (round ? count : count - 1)), flat?.looks),
      down = flat ? 0 : Math.min(...soles(p).map((b) => b.y)) - sole;
    return chained(p.turns, p.hips.clone().setY(p.hips.y - (round ? down : 0)));
  });
  if (flat) {
    const low = Math.min(...made.flatMap(over));
    for (const p of made) {
      p.hips.y -= low;
      for (const a of p.at) a.y -= low;
    }
  }
  const seconds = (last - first) / FPS,
    z = made.map((p) => soles(p)),
    passes = flat
      ? goes / seconds
      : round
        ? z
            .flatMap((now, k) => {
              const then = z[(k + 1) % count],
                f = now[0].y < now[1].y ? 0 : 1;
              return [((now[f].z - then[f].z) * count) / seconds];
            })
            .sort((a, b) => a - b)[Math.floor(count * 0.6)]
        : 0;
  acts[name] = [rows.length, count, +(count / seconds).toFixed(3), +passes.toFixed(3)];
  rows.push(...made);
  const ys = (k) => [Math.min, Math.max].map((f) => f(...made.map((p) => p.at[k].y)).toFixed(2)).join(" to ");
  if (flat)
    console.log(
      "  over the ground",
      TOUCHES.map(({ n }, i) => {
        const ys = made.map((p) => over(p)[i]);
        return `${n} ${Math.min(...ys).toFixed(2)} to ${Math.max(...ys).toFixed(2)}`;
      }).join(", "),
    );
  console.log(
    name,
    acts[name],
    "hips",
    ys(0),
    "head",
    ys(HEAD),
    "head ahead",
    made[0].at[HEAD].z.toFixed(2),
    "metres a round",
    (passes * seconds).toFixed(2),
    "foot down",
    z
      .map(([l, r], k) =>
        l.y <= sole + 0.012 && r.y > sole + 0.012 ? "l" : r.y <= sole + 0.012 && l.y > sole + 0.012 ? "r" : "-",
      )
      .join(""),
  );
}
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray()]),
  four = (list) => list.map((v) => +v.toFixed(4));
if (cells.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({
    wide: cells.length / rows.length,
    acts,
    bones: names,
    above,
    rest: rest.flatMap((p) => four(p.toArray())),
    touches: TOUCHES.map(({ bone, off, thick }) => [bone, ...four([...off.toArray(), thick])]),
  }),
);
console.log(rows.length, "rows,", cells.length * 2, "bytes, sole", sole.toFixed(3));
