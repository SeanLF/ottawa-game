import { readFileSync } from "node:fs";
import { Box3, Matrix4, Vector3 } from "three";
import { writer } from "../../../../tools/models/glb.ts";
import { bodyOf, keptOf, PEOPLE } from "../../../life/people/body.ts";
import { io } from "../../../life/people/gltf-source.ts";
import { armed } from "./hand-grips.ts";

interface SkinPart {
  slot: string;
  v: number[][];
  n: number[][];
  uv: number[][];
  t: number[][];
  bones: number[][];
  weights: number[][];
}
export const bare = async (
  person: string,
  holds: Parameters<typeof armed>[1],
  out: string,
  name: string,
): Promise<void> => {
  const body = bodyOf(person),
    of = (n: string): number => body.names.indexOf(n),
    { moved } = armed(body, holds),
    kept = keptOf(body.names).map(of),
    names = kept.map((b) => body.names[b]);
  const { parts }: { parts: SkinPart[] } = JSON.parse(readFileSync(`${PEOPLE}/bound/${person}.json`, "utf8")),
    skin = parts.find((p) => p.slot.endsWith("_body"))!,
    FINGER = /^(thumb|index|middle|ring|pinky)/,
    LIMB = /^(upperarm|lowerarm|hand)/,
    limbs = names.flatMap((n, k) => (/^(clavicle|upperarm|lowerarm|hand)_/.test(n) ? [k] : [])),
    spots = new Map<number, number>(),
    at: number[] = [],
    up: number[] = [],
    uv: number[] = [],
    joints: number[] = [],
    shares: number[] = [],
    index: number[] = [];
  const homes: ({ bone: number; bent: Matrix4 } | null)[] = body.names.map((n, b) => {
      const s = n.at(-1),
        hand = of(`hand_${s}`);
      if (FINGER.test(n))
        return { bone: limbs.indexOf(kept.indexOf(hand)), bent: moved[hand].clone().invert().multiply(moved[b]) };
      let own = b;
      while (own >= 0 && !limbs.includes(kept.indexOf(own))) own = body.parents[own];
      return own < 0 ? null : { bone: limbs.indexOf(kept.indexOf(own)), bent: new Matrix4() };
    }),
    share = (k: number): number =>
      skin.bones[k].reduce(
        (a, b, q) => a + (FINGER.test(body.names[b]) || LIMB.test(body.names[b]) ? skin.weights[k][q] : 0),
        0,
      );
  for (const t of skin.t) {
    if (t.some((k) => share(k) < 0.6)) continue;
    for (const k of t) {
      if (!spots.has(k)) {
        const p = new Vector3(),
          n = new Vector3(),
          v = new Vector3(skin.v[k][0], skin.v[k][2], skin.v[k][1]).multiplyScalar(0.01),
          w = new Vector3(skin.n[k][0], skin.n[k][2], skin.n[k][1]),
          on = new Map(),
          sum = skin.bones[k].reduce((a, b, q) => a + (homes[b] ? skin.weights[k][q] : 0), 0);
        skin.bones[k].forEach((b, q) => {
          const by = skin.weights[k][q] / sum,
            home = homes[b];
          if (!by || !home) return;
          p.addScaledVector(v.clone().applyMatrix4(home.bent), by);
          n.addScaledVector(w.clone().transformDirection(home.bent), by);
          on.set(home.bone, (on.get(home.bone) ?? 0) + by);
        });
        const best = [...on].sort((a, b) => b[1] - a[1]).slice(0, 4),
          all = best.reduce((a, [, s]) => a + s, 0);
        spots.set(k, at.length / 3);
        at.push(...p.toArray());
        up.push(...n.normalize().toArray());
        uv.push(
          (Math.min(0.999, Math.max(0.001, skin.uv[k][0])) * 1024) / 1536,
          Math.min(0.999, Math.max(0.001, skin.uv[k][1])),
        );
        for (let q = 0; q < 4; q += 1) {
          joints.push(best[q]?.[0] ?? 0);
          shares.push(best[q] ? best[q][1] / all : 0);
        }
      }
      index.push(spots.get(k)!);
    }
  }
  console.log(
    `arms ${await writer(io, false)(`${out}/${name}.glb`, at, up, { TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false], JOINTS_0: ["VEC4", 4, Uint8Array, joints, false], WEIGHTS_0: ["VEC4", 4, Float32Array, shares, false] }, index)} triangles`,
    new Box3().setFromArray(at),
    `on ${limbs.map((k) => names[k]).join(" ")}`,
  );
};
