import { Matrix4, Quaternion, Vector3 } from "three";
import { type Body, cell, rig } from "./pose.ts";

export interface Hold {
  arms: Partial<
    Record<
      "l" | "r",
      [
        spot: [number, number, number],
        fingers: [number, number, number],
        palm: [number, number, number],
        /** Where the elbow points, when it is not down and back. */ elbow?: [number, number, number],
      ]
    >
  >;
  base: "walk" | "stand";
  most?: number;
}
export const HOLDS: Record<string, Hold> = {
  umbrella: {
    base: "walk",
    arms: {
      r: [
        [-0.13, -0.17, 0.27],
        [0.55, 0.35, 0.75],
        [0.75, 0, -0.65],
      ],
    },
  },
  "umbrella-stand": {
    base: "stand",
    most: 24,
    arms: {
      r: [
        [-0.13, -0.17, 0.27],
        [0.55, 0.35, 0.75],
        [0.75, 0, -0.65],
      ],
    },
  },
  bag: {
    base: "walk",
    arms: {
      r: [
        [-0.27, -0.66, 0.03],
        [0, -1, 0.1],
        [1, 0, 0],
      ],
    },
  },
  leash: {
    base: "walk",
    arms: {
      l: [
        [0.26, -0.44, 0.24],
        [0, -0.45, 0.9],
        [-0.7, -0.7, 0],
      ],
    },
  },
  "leash-stand": {
    base: "stand",
    most: 24,
    arms: {
      l: [
        [0.26, -0.44, 0.24],
        [0, -0.45, 0.9],
        [-0.7, -0.7, 0],
      ],
    },
  },
  lead: {
    base: "walk",
    arms: {
      l: [
        [0.31, -0.62, 0.05],
        [0.25, -0.95, 0.1],
        [-0.6, 0, -0.8],
      ],
    },
  },
  led: {
    base: "walk",
    arms: {
      r: [
        [-0.27, -0.25, 0.1],
        [-0.35, 0.9, 0.2],
        [0.3, 0, 0.95],
      ],
    },
  },
  "startle-walk": {
    base: "walk",
    arms: {
      l: [
        [0.2, 0.0, 0.32],
        [-0.12, 1, 0.12],
        [0, -0.12, 1],
      ],
      r: [
        [-0.2, 0.0, 0.32],
        [0.12, 1, 0.12],
        [0, -0.12, 1],
      ],
    },
  },
  pram: {
    base: "walk",
    arms: {
      l: [
        [0.2, -0.38, 0.43],
        [-0.2, -0.1, 0.97],
        [0, -1, -0.1],
      ],
      r: [
        [-0.2, -0.38, 0.43],
        [0.2, -0.1, 0.97],
        [0, -1, -0.1],
      ],
    },
  },
};
const v = ([x, y, z]: readonly number[]) => new Vector3(x, y, z),
  still = new Quaternion();
export const holder = (body: Body) => {
  const { of, rest, arm, start, grip } = rig(body),
    size = (arm("l")[0] + arm("l")[1]) / 0.56;
  const armsOf = (name: string, arms: Hold["arms"] = HOLDS[name].arms): Map<number, Matrix4> => {
    const now = start(),
      out = new Map<number, Matrix4>();
    now.trunk(rest("pelvis").clone(), still, () => still);
    for (const [s, held] of Object.entries(arms) as ["l" | "r", [number[], number[], number[], number[]?]][]) {
      const sign = s === "l" ? 1 : -1,
        shoulder = rest(`upperarm_${s}`),
        [at, along, face, elbow] = held,
        spot = v(at)
          .multiplyScalar(size)
          .add(new Vector3(0, shoulder.y, shoulder.z)),
        fingers = v(along).normalize(),
        palm = v(face),
        flat = palm.addScaledVector(fingers, -palm.dot(fingers)).normalize(),
        { hold, wrist } = grip(s, sign, spot, fingers, sign > 0 ? flat.cross(fingers) : fingers.clone().cross(flat));
      const reach = wrist.clone().sub(shoulder),
        most = (arm(s)[0] + arm(s)[1]) * 0.985;
      now.hand(
        s,
        sign,
        hold,
        reach.length() > most ? reach.setLength(most).add(shoulder) : wrist,
        elbow ? v(elbow) : new Vector3(sign * 0.5, -0.7, -0.5),
      );
      for (const bone of ["clavicle", "upperarm", "lowerarm", "hand"]) {
        const k = of(`${bone}_${s}`),
          c = cell(body, now.pose, k);
        out.set(
          k,
          new Matrix4().set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1),
        );
      }
    }
    return out;
  };
  const with_ = (name: string, chest: Matrix4): Map<number, Matrix4> =>
    new Map([...armsOf(name)].map(([k, m]) => [k, chest.clone().multiply(m)]));
  const palm = (s: "l" | "r"): Vector3 => {
    const hand = rest(`hand_${s}`),
      knuckle = rest(`middle_01_${s}`);
    return knuckle.clone().sub(hand).multiplyScalar(0.86).add(hand);
  };
  return { armsOf, with: with_, palm, of };
};
