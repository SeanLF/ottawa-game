import { readFileSync } from "node:fs";
import {
  AnimationClip,
  AnimationMixer,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { io } from "../../people/source.mjs";

const FPS = 30,
  SIDES = [
    ["l", "Left"],
    ["r", "Right"],
  ],
  UP = new Vector3(0, 1, 0);
const MESH = {
  pelvis: "pelvis",
  low: "spine_01",
  mid: "spine_02",
  chest: "spine_03",
  neck: "neck_01",
  head: "head",
  ...Object.fromEntries(
    SIDES.flatMap(([s]) =>
      ["clavicle", "upperarm", "lowerarm", "hand", "thigh", "calf", "foot", "ball"].map((n) => [
        `${n}_${s}`,
        `${n}_${s}`,
      ]),
    ),
  ),
};
/** Plays a clip on its skeleton with three's own mixer, and reads where every bone is. */
const reader = (root, clip, names, scale) => {
  const mixer = new AnimationMixer(root),
    action = mixer.clipAction(clip),
    found = {};
  action.play();
  for (const [ours, theirs] of Object.entries(names)) {
    root.traverse((o) => {
      if (o.name === theirs) found[ours] = o;
    });
    if (!found[ours]) throw new Error(`no ${theirs}`);
  }
  return {
    frames: Math.round(clip.duration * FPS) + 1,
    at: (k) => {
      mixer.setTime(Math.min(clip.duration - 1e-5, Math.max(0, k / FPS)));
      root.updateMatrixWorld(true);
      return Object.fromEntries(
        Object.entries(found).map(([n, o]) => [
          n,
          { p: o.getWorldPosition(new Vector3()).multiplyScalar(scale), q: o.getWorldQuaternion(new Quaternion()) },
        ]),
      );
    },
  };
};
const mesh = async (file) => {
  const doc = (await io.read(file)).getRoot(),
    made = new Map(),
    root = new Object3D(),
    clip = doc.listAnimations()[0];
  for (const n of doc.listNodes()) {
    const o = new Object3D();
    o.name = n.getName();
    o.position.fromArray(n.getTranslation());
    o.quaternion.fromArray(n.getRotation());
    o.scale.fromArray(n.getScale());
    made.set(n, o);
  }
  for (const [n, o] of made) (made.get(n.getParentNode()) ?? root).add(o);
  const tracks = clip.listChannels().flatMap((c) => {
    const path = c.getTargetPath(),
      s = c.getSampler(),
      out = s.getOutput(),
      values = Array.from({ length: out.getCount() }, (_, k) => out.getElement(k, [])).flat(),
      name = made.get(c.getTargetNode()).uuid,
      times = Array.from(s.getInput().getArray());
    return path === "rotation"
      ? [new QuaternionKeyframeTrack(`${name}.quaternion`, times, values)]
      : path === "translation"
        ? [new VectorKeyframeTrack(`${name}.position`, times, values)]
        : [];
  });
  return reader(root, new AnimationClip("take", -1, tracks), MESH, 1);
};
/** Which way a body faces on the ground, from its hips. */
export const facing = (p) => {
  const side = p.thigh_l.p.clone().sub(p.thigh_r.p).setY(0).normalize(),
    ahead = side.clone().cross(UP);
  return Math.atan2(ahead.x, ahead.z);
};
export const yaw = (a) => new Quaternion().setFromAxisAngle(UP, a);
/** Mesh2Motion's takes: how each bone is turned from a body that stands with its arms out, and where its joints are, in metres. */
export const library = (folder) => {
  const open = new Map(),
    get = (take) => {
      if (!open.has(take)) open.set(take, mesh(`${folder}/m2m/${take}.glb`));
      return open.get(take);
    };
  return async (take) => {
    const t = (await get("rest-pose")).at(0),
      hangs = (await get("idle-a")).at(0),
      own = await get(take),
      base = Object.fromEntries(
        Object.entries(t).map(([n, { q }]) => [n, yaw(facing(t)).invert().multiply(q).invert()]),
      );
    const turned = (p) =>
      Object.fromEntries(
        Object.entries(p).map(([n, { p: at, q }]) => [n, { p: at.clone(), q: q.clone().multiply(base[n]) }]),
      );
    return {
      frames: own.frames,
      at: (k) => turned(own.at(k)),
      hangs: turned(hangs),
      tall: t.pelvis.p.y,
      sole: (t.foot_l.p.y + t.foot_r.p.y) / 2,
    };
  };
};
