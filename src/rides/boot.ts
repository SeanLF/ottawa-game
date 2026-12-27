import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hull, rod, soft, tinted } from "./parts";

const QUIET = { shell: 0x2c3137, cuff: 0x3a4148, toe: 0x23272c, sole: 0x8a5a34, lace: 0xd9cfbb, hub: 0xc8643a },
  STEEL = 0xc6ced3,
  LEATHER = { shell: 0x4c2f1c, cuff: 0x5b3a24, toe: 0x3b2415, sole: 0x23170f, lace: 0xcdb78e };
/** The boots of the crowd are quiet. His own can be told from behind and five metres off. In the 1890s they are leather, with iron under them or wheels of wood. */
const TONES = {
  crowd: {
    blades: { ...QUIET, holder: 0xd9cfbb, run: 0x9aa3a8 },
    wheels: { ...QUIET, holder: 0x9aa3a8, run: 0xd8c9a4 },
  },
  own: {
    blades: {
      shell: 0x1f242a,
      cuff: 0x2b3138,
      toe: 0x14171b,
      sole: 0x14171b,
      lace: 0xf3f1ea,
      holder: 0xf3f1ea,
      run: STEEL,
      hub: 0xd8432b,
    },
    wheels: {
      shell: 0x262b31,
      cuff: 0x1c6f78,
      toe: 0x1a1e22,
      sole: 0x14171b,
      lace: 0xf3f1ea,
      holder: 0xd5d9da,
      run: 0xef7d2d,
      hub: 0xf5f5f1,
    },
  },
  old: {
    blades: { ...LEATHER, holder: 0x6d747a, run: 0xaab2b8, hub: 0x8a5a34 },
    wheels: { ...LEATHER, holder: 0x6d747a, run: 0xb08a56, hub: 0x4a4f54 },
  },
};
export type Whose = keyof typeof TONES;
type Ring = [at: number, low: number, high: number, half: number];
/** From heel to toe, and from the ankle up: rings with a lowest and a highest point, or a back and a front. */
const along = (rings: Ring[], tone: number) => hull(rings, tone).rotateY(-Math.PI / 2),
  RISE = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(1, 0, 0),
  ),
  upward = (rings: Ring[], tone: number) => hull(rings, tone).applyMatrix4(RISE);
/** How high the sole stands on wheels or blades. */
export const HIGH = 0.09;
/** A boot in the space of the standing body: up is y, the toes point along z, the sole is at 0. */
export const boot = (
  paved: boolean,
  whose: Whose = "crowd",
  /** A cover on the blade, to walk on. */ guards = false,
): THREE.BufferGeometry => {
  const t = TONES[whose][paved ? "wheels" : "blades"],
    down = -HIGH;
  const parts = [
    along(
      [
        [-0.094, 0.018, 0.07, 0.012],
        [-0.086, 0.006, 0.1, 0.032],
        [-0.06, 0, 0.13, 0.042],
        [0, 0, 0.132, 0.043],
        [0.05, 0, 0.12, 0.047],
        [0.1, 0, 0.09, 0.052],
        [0.145, 0, 0.074, 0.052],
      ],
      t.shell,
    ),
    along(
      [
        [0.132, 0, 0.081, 0.0525],
        [0.15, 0, 0.074, 0.0535],
        [0.185, 0.001, 0.062, 0.044],
        [0.206, 0.006, 0.049, 0.027],
        [0.214, 0.016, 0.037, 0.01],
      ],
      t.toe,
    ),
    upward(
      [
        [0.07, -0.091, 0.072, 0.042],
        [0.11, -0.086, 0.076, 0.045],
        [0.145, -0.074, 0.083, 0.048],
        [0.18, -0.062, 0.098, 0.053],
        [0.205, -0.056, 0.109, 0.057],
        [0.216, -0.05, 0.106, 0.054],
      ],
      t.cuff,
    ),
    upward(
      [
        [0.14, -0.083, -0.05, 0.02],
        [0.18, -0.076, -0.045, 0.028],
        [0.22, -0.07, -0.048, 0.026],
        [0.238, -0.064, -0.054, 0.014],
      ],
      t.shell,
    ),
    upward(
      [
        [0.09, 0.03, 0.095, 0.02],
        [0.14, 0.05, 0.093, 0.025],
        [0.19, 0.075, 0.113, 0.029],
        [0.235, 0.105, 0.134, 0.026],
        [0.248, 0.116, 0.136, 0.014],
      ],
      t.toe,
    ),
    along(
      [
        [-0.09, -0.008, 0.006, 0.034],
        [0.05, -0.008, 0.006, 0.046],
        [0.13, -0.008, 0.006, 0.052],
        [0.2, -0.005, 0.006, 0.03],
      ],
      t.sole,
    ),
  ];
  for (let k = 0; k < 6; k += 1) {
    const y = 0.096 + k * 0.021,
      z = [0.1, 0.097, 0.096, 0.1, 0.108, 0.117][k];
    parts.push(rod([-0.025, y, z], [0.025, y + 0.006, z], 0.0035, t.lace));
  }
  if (paved && whose !== "own") {
    parts.push(tinted(soft(0.05, 0.012, 0.25, 0.004).translate(0, -0.014, 0.055), t.holder));
    for (const z of [-0.045, 0.145]) {
      parts.push(
        tinted(soft(0.028, 0.036, 0.045, 0.006).translate(0, -0.034, z), t.holder),
        rod([-0.062, down + 0.032, z], [0.062, down + 0.032, z], 0.006, t.hub),
      );
      for (const x of [-0.043, 0.043])
        parts.push(
          tinted(
            new THREE.CylinderGeometry(0.032, 0.032, 0.028, 18).rotateZ(Math.PI / 2).translate(x, down + 0.032, z),
            t.run,
          ),
          tinted(
            new THREE.CylinderGeometry(0.011, 0.011, 0.033, 10).rotateZ(Math.PI / 2).translate(x, down + 0.032, z),
            t.hub,
          ),
        );
    }
  } else if (paved) {
    parts.push(
      tinted(soft(0.036, 0.032, 0.27, 0.006).translate(0, -0.022, 0.062), t.holder),
      tinted(soft(0.03, 0.03, 0.045, 0.01).translate(0, -0.035, -0.115), t.toe),
    );
    for (let k = 0; k < 4; k += 1)
      for (const [r, w, tone] of [
        [0.038, 0.022, t.run],
        [0.014, 0.027, t.hub],
      ] as const)
        parts.push(
          tinted(
            new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(0, down + 0.038, -0.055 + k * 0.078),
            tone,
          ),
        );
  } else {
    parts.push(
      along(
        [
          [-0.085, -0.045, -0.002, 0.012],
          [-0.03, -0.045, -0.002, 0.012],
        ],
        t.holder,
      ),
      along(
        [
          [0.1, -0.045, -0.002, 0.012],
          [0.165, -0.045, -0.002, 0.012],
        ],
        t.holder,
      ),
      along(
        [
          [-0.1, -0.054, -0.036, 0.008],
          [0.19, -0.054, -0.036, 0.008],
        ],
        t.holder,
      ),
    );
    parts.push(
      guards
        ? along(
            [
              [-0.108, down, -0.05, 0.011],
              [0.21, down, -0.05, 0.011],
            ],
            t.hub,
          )
        : along(
            [
              [-0.112, down + 0.016, -0.046, 0.003],
              [-0.095, down + 0.002, -0.046, 0.003],
              [0, down, -0.046, 0.003],
              [0.15, down, -0.046, 0.003],
              [0.2, down + 0.008, -0.04, 0.003],
              [0.222, down + 0.026, -0.036, 0.003],
            ],
            t.run,
          ),
    );
  }
  return mergeGeometries(parts);
};
