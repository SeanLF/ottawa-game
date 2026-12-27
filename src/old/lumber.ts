import * as THREE from "three";
import { keepOut, type Outline } from "../core/around";
import { me, patch, uni } from "../core/core";
import { vapour } from "../parts/vapour";
import { oldWave, past } from "../core/past";
import { openIce } from "../water/life";
import drift from "./drift.json";
import { boards as wharves } from "./harbour";
import falls from "./lumber.json";
import { car, chain, HEARTH, log, pile, raft } from "./timber";

/** The wood at the falls and the wood that floats on from there. */
const data = {
  ...falls,
  piles: [...falls.piles, ...wharves],
  booms: [...falls.booms, ...drift.booms],
  logs: [...falls.logs, ...drift.logs],
  rafts: [...falls.rafts, ...drift.rafts],
};
const WIDE = 3.7,
  DEEP = 4.9,
  SEEN = 2600,
  NEAR = 700,
  CAST = 330,
  RAILS = 0.31,
  PLANK = 0.4,
  WAY = 1.15,
  UP = new THREE.Vector3(0, 1, 0);
/** Boards lie in thin layers with air between them; on the short sides one sees their ends. From afar the lines run together. Fresh boards are yellow, old ones grey. */
const boards = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.92 }),
  "old-boards",
  "attribute vec2 own; attribute float lid; varying vec4 vPile; varying vec2 vOwn;",
  "vPile = vec4(abs(normal.x) > 0.5 ? position.z : position.x, position.y * length(instanceMatrix[1].xyz), abs(normal.z) > 0.5 ? 1.0 : 0.0, lid); vOwn = own;",
  `varying vec4 vPile; varying vec2 vOwn;
float gapB(float x, float each, float half1) { float f = abs(fract(x / each + 0.5) - 0.5) * each, s = fwidth(x) + 1e-5, sharp = clamp((half1 + s * 0.5 - f) / s, 0.0, 1.0); return mix(sharp, 2.0 * half1 / each, smoothstep(0.25, 0.7, s / each)); }`,
  {
    color_fragment: `float rowB = floor(vPile.y / 0.056), closeB = 1.0 - smoothstep(0.01, 0.04, fwidth(vPile.y)), wideB = floor(vPile.x / 0.25 + 0.5 * mod(rowB, 2.0));
vec3 boardB = mix(vec3(0.47, 0.345, 0.195), vec3(0.205, 0.182, 0.155), vOwn.x) * (0.90 + 0.22 * hash2(vec2(floor(vPile.y / 0.7), vOwn.y * 91.0)));
if (vPile.w > 0.5) boardB *= (1.12 + 0.2 * hash2(vec2(floor(vPile.x / 0.28), vOwn.y * 17.0))) * (1.0 - 0.5 * gapB(vPile.x, 0.28, 0.012));
else { boardB *= mix(1.0, 0.78 + 0.44 * hash2(vec2(rowB, vPile.z * wideB + vOwn.y * 37.0)), closeB); boardB *= 1.0 - 0.86 * gapB(vPile.y, 0.056, 0.011); boardB *= 1.0 - 0.7 * vPile.z * gapB(vPile.x + 0.125 * mod(rowB, 2.0) * closeB, 0.25, 0.012); boardB *= mix(0.22, 1.0, smoothstep(0.16, 0.30, vPile.y)); }
if (vPile.w > 0.5) boardB = mix(boardB, vec3(0.76, 0.80, 0.86), smoothstep(0.12, 0.45, uSeason.x) * (0.82 + 0.18 * hash2(vec2(vOwn.y * 53.0, 2.0))));
diffuseColor.rgb = boardB;`,
  },
);
const wood = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), "old-wood", "", "", "", {}),
  track = patch(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
    }),
    "old-track",
    "",
    "",
    "",
    {},
  );
/** Wood in the water: it rides on the small waves, and its lower half is wet and dark. */
const afloat = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.6 }),
  "old-afloat",
  "varying float vHigh;",
  "vHigh = position.y; transformed.y += (uSeason.x > 0.9 ? 5.0 : 1.0) * 0.035 * mix(sin(uT * 0.9 + instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.09), 1.0, step(0.9, uSeason.x)) / max(length(instanceMatrix[1].xyz), 0.01);",
  "varying float vHigh;",
  { color_fragment: "diffuseColor.rgb *= mix(0.35, 1.0, smoothstep(-0.1, 0.45, vHigh));" },
);
const turned = (degrees: number): THREE.Quaternion =>
  new THREE.Quaternion().setFromAxisAngle(UP, (degrees * Math.PI) / 180);
const many = (
  g: THREE.BufferGeometry,
  m: THREE.Material,
  list: readonly THREE.Matrix4[],
  label: string,
): THREE.InstancedMesh => {
  const mesh = new THREE.InstancedMesh(g, m, Math.max(1, list.length));
  list.forEach((q, k) => mesh.setMatrixAt(k, q));
  mesh.count = list.length;
  mesh.name = label;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
};
const rows = (flat: readonly number[], n: number): number[][] =>
  Array.from({ length: Math.floor(flat.length / n) }, (_, k) => flat.slice(k * n, k * n + n));

const piles = (
  stack: THREE.BufferGeometry,
  { turn, piles: flat }: { turn: number; piles: number[] },
): THREE.InstancedMesh => {
  const list = rows(flat, 6),
    g = stack.clone();
  g.setAttribute(
    "own",
    new THREE.InstancedBufferAttribute(
      Float32Array.from(list.flatMap(([x, y, , , age]) => [age, Math.abs(Math.sin(x * 1.7 + y)) % 1])),
      2,
    ),
  );
  return many(
    g,
    boards,
    list.map(([x, y, z, high, , row]) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, z, -y), turned(turn + row * 180), new THREE.Vector3(1, high, 1)),
    ),
    "lumber",
  );
};
/** The light rails of a yard as one mesh: two strips of iron on a way of planks. */
const laid = (runs: readonly number[][]): THREE.Mesh => {
  const at: number[] = [],
    tone: number[] = [],
    index: number[] = [];
  const quad = (p: readonly [number, number, number][], c: readonly number[]): void => {
    const o = at.length / 3;
    for (const [x, y, z] of p) {
      at.push(x, z, -y);
      tone.push(...c);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (const run of runs) {
    const line = rows(run, 3);
    for (let k = 1; k < line.length; k += 1) {
      const [[ax, ay, az], [bx, by, bz]] = [line[k - 1], line[k]],
        l = Math.hypot(bx - ax, by - ay),
        ux = (bx - ax) / l,
        uy = (by - ay) / l,
        on = (u: number, v: number, up: number): [number, number, number] => [
          ax + ux * u - uy * v,
          ay + uy * u + ux * v,
          az + ((bz - az) * u) / l + up,
        ];
      for (let u = PLANK / 2; u < l; u += PLANK) {
        const s = Math.abs(Math.sin((ax + ux * u) * 12.9898 + (ay + uy * u) * 78.233)) % 1,
          h = PLANK / 2 - 0.012,
          w = WAY + 0.16 * (s - 0.5),
          tone = 0.75 + 0.5 * ((s * 7.3) % 1);
        quad(
          [on(u - h, -w, 0.05), on(u + h, -w, 0.05), on(u + h, w, 0.05), on(u - h, w, 0.05)],
          [0.255 * tone, 0.212 * tone, 0.152 * tone],
        );
      }
      for (const v of [-RAILS, RAILS]) {
        quad(
          [on(0, v - 0.03, 0.11), on(l, v - 0.03, 0.11), on(l, v + 0.03, 0.11), on(0, v + 0.03, 0.11)],
          [0.16, 0.13, 0.115],
        );
        for (const e of [-0.03, 0.03])
          quad(
            e < 0
              ? [on(0, v + e, 0), on(l, v + e, 0), on(l, v + e, 0.11), on(0, v + e, 0.11)]
              : [on(l, v + e, 0), on(0, v + e, 0), on(0, v + e, 0.11), on(l, v + e, 0.11)],
            [0.06, 0.05, 0.045],
          );
      }
    }
  }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(tone, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return Object.assign(new THREE.Mesh(g, track), { name: "yard rails", receiveShadow: true });
};
const floating = (): THREE.Object3D[] => {
  const one = log(),
    link = chain(),
    hue = new THREE.Color();
  return data.logs.flatMap((held, k) => {
    const ends = rows(data.booms[k], 5),
      boom = ends.map(([ax, ay, bx, by, z]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3((ax + bx) / 2, z + 0.12, -(ay + by) / 2),
          turned((Math.atan2(by - ay, bx - ax) * 180) / Math.PI),
          new THREE.Vector3(Math.hypot(bx - ax, by - ay), 0.3, 0.3),
        ),
      );
    const loose = rows(held, 6).map(([x, y, z, way, long, r]) =>
        new THREE.Matrix4().compose(new THREE.Vector3(x, z + r * 0.3, -y), turned(way), new THREE.Vector3(long, r, r)),
      ),
      wild = many(one, afloat, [...boom, ...loose], "logs");
    for (let q = 0; q < wild.count; q += 1) {
      const s = Math.abs(Math.sin(q * 12.9898 + k)) % 1;
      wild.setColorAt(
        q,
        q < boom.length
          ? hue.setRGB(0.21, 0.16, 0.11)
          : hue.setRGB(0.17, 0.12, 0.08).lerp(new THREE.Color(0.4, 0.3, 0.19), s * s),
      );
    }
    const chains = many(
      link,
      wood,
      ends.slice(1).flatMap(([ax, ay, , , z], q) => {
        const [, , bx, by] = ends[q];
        return Math.hypot(ax - bx, ay - by) > 2
          ? []
          : [
              new THREE.Matrix4().compose(
                new THREE.Vector3((ax + bx) / 2, z + 0.12, -(ay + by) / 2),
                turned((Math.atan2(ay - by, ax - bx) * 180) / Math.PI),
                new THREE.Vector3(1, 1, 1),
              ),
            ];
      }),
      "boom chains",
    );
    return [wild, chains];
  });
};
/** The lumber of about 1893 round the falls: the yards with their rails and push cars, and on the open river the booms, their logs and the timber rafts. It is made on his first visit to that time, one yard at a time, and hidden in the others. */
export const lumber = (scene: THREE.Scene) => {
  const land = new THREE.Group(),
    river = new THREE.Group(),
    yards: { mesh: THREE.InstancedMesh; rails: THREE.Mesh | null }[] = [],
    stack = pile(WIDE, DEEP),
    rafts: THREE.Mesh[] = [],
    todo = [...data.piles];
  land.visible = river.visible = false;
  scene.add(land, river);
  keepOut(
    data.blocks.map((b): Outline => rows(b, 2).map(([x, y]): [number, number] => [x, y])),
    past,
  );
  let smoke: THREE.Mesh | null = null,
    ready = false;
  const nearest = new Map<number[], string>();
  for (const run of data.rails) {
    let best = "",
      far = Infinity;
    for (const { name, piles: flat } of data.piles)
      for (let k = 0; k < flat.length; k += 60) {
        const d = Math.hypot(flat[k] - run[0], flat[k + 1] - run[1]);
        if (d < far) {
          far = d;
          best = name;
        }
      }
    nearest.set(run, best);
  }
  const build = (): void => {
    const yard = todo.shift();
    if (yard) {
      const mesh = piles(stack, yard),
        runs = data.rails.filter((r) => nearest.get(r) === yard.name),
        rails = runs.length ? laid(runs) : null;
      yards.push({ mesh, rails });
      land.add(mesh);
      if (rails) land.add(rails);
      return;
    }
    land.add(
      many(
        car(),
        wood,
        rows(data.cars, 5).map(([x, y, z, turn]) =>
          new THREE.Matrix4().compose(new THREE.Vector3(x, z + 0.06, -y), turned(turn), new THREE.Vector3(1, 1, 1)),
        ),
        "push cars",
      ),
    );
    river.add(...floating());
    const body = raft();
    for (const {
      at: [x, y],
      turn,
      z,
    } of data.rafts) {
      const m = new THREE.Mesh(body, wood);
      m.position.set(x, z, -y);
      m.quaternion.copy(turned(turn));
      Object.assign(m, { name: "timber raft", castShadow: true, receiveShadow: true });
      rafts.push(m);
      river.add(m);
    }
    smoke = vapour(
      rafts.map((m) => {
        const p = new THREE.Vector3(...HEARTH).applyQuaternion(m.quaternion).add(m.position);
        return [p.x, -p.z, p.y, 0.34, 0.35];
      }),
    );
    scene.add(smoke);
    ready = true;
  };
  return {
    /** Every frame. */
    step: (now: number): void => {
      const here = past() || oldWave(),
        open = here && !openIce(uni.uSeason.value.x);
      land.visible = river.visible = here;
      if (smoke) smoke.visible = open;
      if (!here) return;
      if (!ready) build();
      for (const { mesh, rails } of yards) {
        const { center, radius } = mesh.boundingSphere ?? { center: mesh.position, radius: 0 },
          far = Math.hypot(center.x - me.x, center.z + me.y) - radius;
        mesh.visible = past(center.x, -center.z) && far < SEEN;
        mesh.castShadow = far < CAST;
        if (rails) rails.visible = mesh.visible && far < NEAR;
      }
      rafts.forEach((m, k) => {
        m.visible = past(m.position.x, -m.position.z);
        m.position.y = data.rafts[k].z + 0.03 * Math.sin(now / 1400 + k * 2);
      });
    },
  };
};
