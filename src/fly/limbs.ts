import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Stance } from "./stage.ts";

/** One way to hold himself: where the hips are, and four numbers for the turn of each bone against the one that carries it. */
export interface Held {
  hips: number[];
  turns: number[];
  fists: number[];
}
export interface Limbs {
  bones: string[];
  parents: number[];
  rest: number[][];
  stances: Record<Stance, Held>;
}
/** Mixes stances joint by joint, so no bone gets shorter on the way from one to the other, and turns single bones further. */
export const limbs = ({ bones, parents, rest, stances }: Limbs) => {
  const at = rest.map((p) => new Vector3(...p)),
    gaps = at.map((p, k) => (parents[k] < 0 ? p.clone() : p.clone().sub(at[parents[k]]))),
    turn = at.map(() => new Quaternion()),
    place = at.map(() => new Vector3()),
    more = at.map(() => new Vector3()),
    hips = new Vector3(),
    q = new Quaternion(),
    axis = new Vector3(),
    m = new Matrix4(),
    from = new Vector3();
  const names = Object.keys(stances) as Stance[],
    cells = new Uint16Array(bones.length * 12),
    fists: [number, number] = [0, 0],
    of = (bone: string): number => {
      const k = bones.indexOf(bone);
      if (k < 0) throw new Error(`he has no ${bone}`);
      return k;
    };
  return {
    cells,
    fists,
    turn,
    place,
    /** How much further a bone turns than its stance says: an axis in his own frame, as long as the angle in radians. */
    nudge: (bone: string): Vector3 => more[of(bone)],
    mix: (share: Readonly<Record<Stance, number>>): void => {
      const all = names.reduce((sum, n) => sum + share[n], 0) || 1;
      hips.set(0, 0, 0);
      fists[0] = fists[1] = 0;
      for (const n of names) {
        const w = share[n] / all,
          { hips: h, fists: f } = stances[n];
        hips.x += h[0] * w;
        hips.y += h[1] * w;
        hips.z += h[2] * w;
        fists[0] += f[0] * w;
        fists[1] += f[1] * w;
      }
      bones.forEach((_, k) => {
        let x = 0,
          y = 0,
          z = 0,
          w = 0;
        for (const n of names) {
          const s = share[n] / all;
          if (s < 1e-4) continue;
          const t = stances[n].turns,
            o = k * 4,
            side = x * t[o] + y * t[o + 1] + z * t[o + 2] + w * t[o + 3] < 0 ? -s : s;
          x += t[o] * side;
          y += t[o + 1] * side;
          z += t[o + 2] * side;
          w += t[o + 3] * side;
        }
        const up = parents[k],
          angle = more[k].length();
        turn[k].set(x, y, z, w).normalize();
        if (up < 0) place[k].copy(hips);
        else {
          place[k].copy(gaps[k]).applyQuaternion(turn[up]).add(place[up]);
          turn[k].premultiply(turn[up]);
        }
        if (angle > 1e-5) turn[k].premultiply(q.setFromAxisAngle(axis.copy(more[k]).divideScalar(angle), angle));
        const e = m.makeRotationFromQuaternion(turn[k]).elements,
          t = from.copy(at[k]).applyQuaternion(turn[k]);
        [
          e[0],
          e[4],
          e[8],
          place[k].x - t.x,
          e[1],
          e[5],
          e[9],
          place[k].y - t.y,
          e[2],
          e[6],
          e[10],
          place[k].z - t.z,
        ].forEach((v, i) => {
          cells[k * 12 + i] = DataUtils.toHalfFloat(v);
        });
      });
    },
  };
};
/** Follows a goal like a weight on a spring: late, and a little past it. `beat` in rad/s, `calm` 1 is without swinging. `knock` gives it speed at once. */
export const spring = (beat: number, calm: number) => {
  const at = new Vector3(),
    speed = new Vector3();
  return {
    at,
    knock: (x: number, y: number, z: number): void => {
      speed.x += x;
      speed.y += y;
      speed.z += z;
    },
    still: (): void => {
      at.set(0, 0, 0);
      speed.set(0, 0, 0);
    },
    step: (to: Vector3, dt: number): Vector3 => {
      const n = Math.max(1, Math.ceil(dt * 60)),
        h = Math.min(dt, 0.1) / n;
      for (let k = 0; k < n; k += 1) {
        speed.x += ((to.x - at.x) * beat * beat - 2 * calm * beat * speed.x) * h;
        speed.y += ((to.y - at.y) * beat * beat - 2 * calm * beat * speed.y) * h;
        speed.z += ((to.z - at.z) * beat * beat - 2 * calm * beat * speed.z) * h;
        at.addScaledVector(speed, h);
      }
      return at;
    },
  };
};
