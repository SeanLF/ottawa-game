// @ts-nocheck
// Puts the recordings of recorded.json on the bodies of the grown people.
// node src/getup/bake.ts <folder with cmu/*.bvh and m2m/*.glb> <folk folder> <out folder>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { AnimationMixer, Quaternion, Vector3 } from "three";
import { BVHLoader } from "three/examples/jsm/loaders/BVHLoader.js";
import { facing, library, yaw } from "../games/zombies/recorded.ts";
import { onto } from "../games/zombies/onto.ts";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { cell, rig } from "../people/pose.ts";
import { ease, STILL, stances } from "../people/stance.ts";
import { lowest } from "./ground.ts";
import table from "./recorded.json" with { type: "json" };

const NAMES = { takes: "getup-1", quick: "me-getup-1" },
  METRES = 0.056444,
  ENDS = 0.7,
  HAND = 0.06,
  UP = new Vector3(0, 1, 0),
  SIDES = [
    ["l", "Left"],
    ["r", "Right"],
  ];
const BONES = {
  pelvis: "Hips",
  low: "LowerBack",
  mid: "Spine",
  chest: "Spine1",
  neck: "Neck",
  head: "Head",
  ...Object.fromEntries(
    SIDES.flatMap(([s, side]) =>
      [
        ["clavicle", "Shoulder"],
        ["upperarm", "Arm"],
        ["lowerarm", "ForeArm"],
        ["hand", "Hand"],
        ["thigh", "UpLeg"],
        ["calf", "Leg"],
        ["foot", "Foot"],
        ["ball", "ToeBase"],
      ].map(([n, theirs]) => [`${n}_${s}`, side + theirs]),
    ),
  ),
};
/** One recording: every bone as it is turned from the body that stands with its arms out, which is the first picture of each file. */
const recording = (file) => {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(file, "utf8")),
    [root] = skeleton.bones,
    mixer = new AnimationMixer(root),
    by = Object.fromEntries(
      Object.entries(BONES).map(([ours, theirs]) => [ours, skeleton.bones.find((b) => b.name === theirs)]),
    );
  mixer.clipAction(clip).play();
  const at = (t) => {
    mixer.setTime(t);
    root.updateMatrixWorld(true);
    return Object.fromEntries(
      Object.entries(by).map(([n, b]) => [
        n,
        { p: b.getWorldPosition(new Vector3()).multiplyScalar(METRES), q: b.getWorldQuaternion(new Quaternion()) },
      ]),
    );
  };
  const stands = at(0),
    way = yaw(facing(stands)).invert(),
    base = Object.fromEntries(Object.entries(stands).map(([n, { q }]) => [n, way.clone().multiply(q).invert()])),
    turned = (p) =>
      Object.fromEntries(Object.entries(p).map(([n, { p: v, q }]) => [n, { p: v, q: q.multiply(base[n]) }]));
  const heel = (p) => (p.foot_l.p.y + p.foot_r.p.y) / 2;
  return {
    at: (t) => turned(at(t)),
    /** The hips of the first picture are anywhere, so its legs give the height, over soles that stand on the ground in the last. */ like: (
      last,
    ) => {
      const sole = heel(last);
      return { hangs: turned(at(0)), tall: stands.pelvis.p.y - heel(stands) + sole, sole };
    },
  };
};
/** The same picture seen from where he will stand in the end, facing ahead. No hand and no elbow goes under the floor, as some do in the recordings. */
const seen = (p, middle, turn) =>
  Object.fromEntries(
    Object.entries(p).map(([n, { p: at, q }]) => {
      const to = at.clone().sub(middle).applyQuaternion(turn);
      if (/^(hand|lowerarm)/.test(n)) to.y = Math.max(HAND, to.y);
      return [n, { p: to, q: turn.clone().multiply(q) }];
    }),
  );
/** Goes over from the last pictures into somebody who stands at ease. His feet do not slide there: one after the other takes a step. */
const settles = (body) => {
  const { of, start } = rig(body),
    { solve, show } = stances(body),
    still = show(solve(STILL));
  return (from, u) => {
    const now = start(),
      a = (n) => from.at[of(n)],
      q = (n) => from.turn[of(n)],
      b = (n) => still.at[of(n)],
      r = (n) => still.turn[of(n)],
      k = ease(0, 1, u),
      hips = a("pelvis").clone().lerp(b("pelvis"), k);
    now.trunk(hips, q("pelvis").clone().slerp(r("pelvis"), k), (share) => {
      const n = `spine_0${Math.round(share * 5)}`;
      return q(n).clone().slerp(r(n), k);
    });
    now.head(q("head").clone().slerp(r("head"), k));
    SIDES.forEach(([s], i) => {
      const sign = i ? -1 : 1,
        step = ease(i * 0.45, 0.55 + i * 0.45, u),
        out = (at) => (up, mid, end) =>
          at(`${mid}_${s}`)
            .clone()
            .sub(
              at(`${up}_${s}`)
                .clone()
                .lerp(at(`${end}_${s}`), 0.5),
            )
            .normalize(),
        elbow = out(a)("upperarm", "lowerarm", "hand").lerp(out(b)("upperarm", "lowerarm", "hand"), k),
        knee = out(a)("thigh", "calf", "foot").lerp(out(b)("thigh", "calf", "foot"), k);
      const shoulder = now.at[of(`upperarm_${s}`)],
        wrist = a(`hand_${s}`)
          .clone()
          .sub(a(`upperarm_${s}`))
          .lerp(
            b(`hand_${s}`)
              .clone()
              .sub(b(`upperarm_${s}`)),
            k,
          )
          .add(shoulder);
      now.hand(
        s,
        sign,
        q(`hand_${s}`)
          .clone()
          .slerp(r(`hand_${s}`), k),
        wrist,
        elbow,
      );
      const ankle = a(`foot_${s}`)
          .clone()
          .lerp(b(`foot_${s}`), step),
        far = a(`foot_${s}`).distanceTo(b(`foot_${s}`));
      ankle.y += Math.sin(Math.PI * step) * Math.min(0.07, far * 0.4);
      now.step(
        s,
        ankle,
        q(`foot_${s}`)
          .clone()
          .slerp(r(`foot_${s}`), step),
        knee,
      );
    });
    return now.pose;
  };
};
const raised = (pose, by) => ({ ...pose, at: pose.at.map((p) => p.clone().addScaledVector(UP, by)) });
/** The highest of the neighbours, then their middle: he is lifted out of the ground and never jumps. */
const evened = (list, wide) => {
  const near = (k) => list.slice(Math.max(0, k - wide), k + wide + 1),
    most = list.map((_, k) => Math.max(...near(k)));
  return most.map((_, k) => {
    const n = most.slice(Math.max(0, k - wide), k + wide + 1);
    return n.reduce((a, b) => a + b) / n.length;
  });
};
const [, , raw, folk, out] = process.argv,
  m2m = library(raw);
/** Its pictures come at 30 a second, turned already as `recording` does it. */
const drawn = async (take) => {
  const { at, hangs, tall, sole } = await m2m(take);
  return { at: (t) => at(t * 30), like: () => ({ hangs, tall, sole }) };
};
const bake = async (rows, name, only) => {
  if (existsSync(`${out}/${name}.json`)) {
    console.log(
      `${name} is there already and the page may read it: a changed one needs a new name here and in takes.ts`,
    );
    return;
  }
  const sorts = {},
    acts = {},
    takes = await Promise.all(
      Object.entries(rows).map(async ([take, row]) => {
        const file = `${raw}/cmu/${row.take}.bvh`,
          { at, like } = existsSync(file) ? recording(file) : await drawn(row.take),
          last = at(row.to),
          middle = last.foot_l.p.clone().add(last.foot_r.p).multiplyScalar(0.5).setY(0),
          turn = yaw(-facing(last)),
          n = Math.round((row.to - row.from) * table.fps) + 1;
        return {
          take,
          row,
          like: like(last),
          pictures: Array.from({ length: n }, (_, k) => seen(at(row.from + k / table.fps), middle, turn)),
        };
      }),
    );
  for (const { id } of JSON.parse(readFileSync(`${folk}/index.json`, "utf8"))) {
    const sort = id.replace(/_\d+$/, "");
    if (sorts[sort] || !only.includes(sort)) continue;
    const body = bodyOf(id),
      kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
      put = onto(body),
      eases = settles(body),
      all = [],
      cells = (pose) => kept.flatMap((q) => cell(body, pose, q));
    for (const { take, row, like, pictures } of takes) {
      const poses = pictures.map((p) => put(p, like).pose),
        sunk = poses.map((p) => -lowest(sort, cells(p))),
        ground = evened(sunk, 2),
        first = all.length,
        steps = Math.round(ENDS * table.fps);
      poses.forEach((p, k) => {
        all.push(cells(raised(p, ground[k])));
      });
      const end = raised(poses[poses.length - 1], ground[poses.length - 1]);
      for (let k = 1; k <= steps; k += 1) all.push(cells(eases(end, k / steps)));
      acts[take] = {
        first,
        count: all.length - first,
        lies: Math.round((row.lies - row.from) * table.fps),
        ...(row.old && { old: true }),
        ...(rows === table.quick && { quick: true }),
      };
      if (sort === "Male_Adult")
        console.log(
          take,
          all.length - first,
          "pictures, sunk",
          Math.min(...sunk).toFixed(3),
          "to",
          Math.max(...sunk).toFixed(3),
        );
    }
    sorts[sort] = all.length;
    writeFileSync(`${out}/${name}-${sort}.pose`, new Uint16Array(all.flat().map(half)));
  }
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ fps: table.fps, takes: acts }));
  console.log(name, sorts);
};
await bake(table.takes, NAMES.takes, ["Male_Adult", "Female_Adult"]);
await bake(table.quick, NAMES.quick, ["Male_Adult"]);
