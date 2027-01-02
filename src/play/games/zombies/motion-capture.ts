import type { Node as GltfNode } from "@gltf-transform/core";
import {
  AnimationClip,
  AnimationMixer,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { io } from "../../../life/people/gltf-source.ts";
import type { RecordedPose } from "./pose-retargeting.ts";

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
const reader = (root: Object3D, clip: AnimationClip, names: Record<string, string>, scale: number) => {
  const mixer = new AnimationMixer(root),
    action = mixer.clipAction(clip),
    found: Record<string, Object3D> = {};
  action.play();
  for (const [ours, theirs] of Object.entries(names)) {
    root.traverse((o) => {
      if (o.name === theirs) found[ours] = o;
    });
    if (!found[ours]) throw new Error(`no ${theirs}`);
  }
  return {
    frames: Math.round(clip.duration * FPS) + 1,
    at: (k: number): RecordedPose => {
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
const mesh = async (file: string) => {
  const doc = (await io.read(file)).getRoot(),
    made = new Map<GltfNode, Object3D>(),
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
  for (const [n, o] of made) (made.get(n.getParentNode()!) ?? root).add(o);
  const tracks = clip.listChannels().flatMap((c) => {
    const path = c.getTargetPath(),
      s = c.getSampler()!,
      out = s.getOutput()!,
      values = Array.from({ length: out.getCount() }, (_, k) => out.getElement(k, [])).flat(),
      name = made.get(c.getTargetNode()!)!.uuid,
      times = Array.from(s.getInput()!.getArray()!);
    return path === "rotation"
      ? [new QuaternionKeyframeTrack(`${name}.quaternion`, times, values)]
      : path === "translation"
        ? [new VectorKeyframeTrack(`${name}.position`, times, values)]
        : [];
  });
  return reader(root, new AnimationClip("take", -1, tracks), MESH, 1);
};
export const facing = (p: RecordedPose): number => {
  const side = p.thigh_l.p.clone().sub(p.thigh_r.p).setY(0).normalize(),
    ahead = side.clone().cross(UP);
  return Math.atan2(ahead.x, ahead.z);
};
export const yaw = (a: number): Quaternion => new Quaternion().setFromAxisAngle(UP, a);
export interface Take {
  frames: number;
  at: (k: number) => RecordedPose;
  hangs: RecordedPose;
  tall: number;
  sole: number;
}
export const library = (folder: string) => {
  const open = new Map<string, ReturnType<typeof mesh>>(),
    get = (take: string): ReturnType<typeof mesh> => {
      let made = open.get(take);
      if (!made) {
        made = mesh(`${folder}/m2m/${take}.glb`);
        open.set(take, made);
      }
      return made;
    };
  return async (take: string): Promise<Take> => {
    const t = (await get("rest-pose")).at(0),
      hangs = (await get("idle-a")).at(0),
      own = await get(take),
      base = Object.fromEntries(
        Object.entries(t).map(([n, { q }]) => [n, yaw(facing(t)).invert().multiply(q).invert()]),
      );
    const turned = (p: RecordedPose): RecordedPose =>
      Object.fromEntries(
        Object.entries(p).map(([n, { p: at, q }]) => [n, { p: at.clone(), q: q.clone().multiply(base[n]) }]),
      );
    return {
      frames: own.frames,
      at: (k: number) => turned(own.at(k)),
      hangs: turned(hangs),
      tall: t.pelvis.p.y,
      sole: (t.foot_l.p.y + t.foot_r.p.y) / 2,
    };
  };
};
