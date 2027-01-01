import { logFrozen } from "../draw/blocks/weather.ts";
import { sineNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  fwidth,
  mix,
  normalGeometry,
  positionGeometry,
  referenceAttribute,
  sin,
  smoothstep,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { keepOut, type Outline } from "../core/around";
import { me, uni } from "../core/core";
import { drawnShape } from "../buildings/drawn-shape.ts";
import { vapour } from "../parts/vapour";
import { oldWave, past } from "../core/past";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { openIce } from "../contracts/surfaces.ts";
import drift from "./drift.json";
import { boards as wharves } from "./harbour";
import falls from "./lumber.json";
import { car, chain, HEARTH, log, pile, raft } from "./timber";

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
const boards = new Surface("lumber piles", () => {
  const own = varying(attribute<"vec2">("own", "vec2")) as unknown as Node<"vec2">,
    lid = varying(attribute<"float">("lid", "float")) as unknown as Node<"float">,
    im = referenceAttribute("instanceMatrix", "mat4") as unknown as {
      mul: (v: Node<"vec4">) => Node<"vec4">;
    },
    scaleY = im.mul(vec4(0, 1, 0, 0)).xyz.length(),
    p = positionGeometry,
    n = normalGeometry,
    across = varying(n.x.abs().greaterThan(0.5).select(p.z, p.x)) as unknown as Node<"float">,
    high = varying(p.y.mul(scaleY)) as unknown as Node<"float">,
    face = varying(n.z.abs().greaterThan(0.5).select(float(1), float(0))) as unknown as Node<"float">,
    close = smoothstep(0.01, 0.04, fwidth(high)).oneMinus(),
    grain = sineNode(high.mul(91).add(across.mul(37)).add(own.y.mul(741))),
    row = high.div(0.056).floor(),
    rowSeed = sineNode(row.mul(127.1).add(own.y.mul(917))),
    base = mix(vec3(0.47, 0.345, 0.195), vec3(0.205, 0.182, 0.155), own.x)
      .mul(grain.mul(0.22).add(0.9))
      .mul(rowSeed.mul(0.22).add(0.9)),
    gap = smoothstep(0.44, 0.49, high.div(0.056).fract().sub(0.5).abs()).mul(close),
    joint = smoothstep(0.44, 0.49, across.add(row.mod(2).mul(0.125)).div(0.25).fract().sub(0.5).abs())
      .mul(close)
      .mul(face),
    lidGap = smoothstep(0.44, 0.49, across.div(0.28).fract().sub(0.5).abs()).mul(close),
    foot = mix(float(0.22), float(1), smoothstep(0.16, 0.3, high)).mul(
      mix(float(0.66), float(1), smoothstep(0.02, 0.4, high.add(grain.mul(0.12)))),
    ),
    side = base.mul(gap.mul(-0.86).add(1)).mul(joint.mul(-0.7).add(1)).mul(foot),
    top = base.mul(lidGap.mul(-0.5).add(1)),
    pixel = mix(side, top, lid) as unknown as ReturnType<typeof vec3>;
  return { look: "wood", pixel };
});
const wood = new THREE.MeshStandardMaterial({ name: "old-wood", vertexColors: true, roughness: 0.9 }),
  track = Object.assign(
    new Surface("old track", () => ({
      look: "piece",
      pixel: attribute<"vec3">("color", "vec3") as unknown as ReturnType<typeof vec3>,
      rough: float(0.75) as unknown as ReturnType<typeof float>,
    })),
    { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 },
  );
const afloat = new Surface("floating logs", () => {
  const high = varying(positionGeometry.y) as unknown as ReturnType<typeof float>,
    shade = mix(float(0.35), float(1), smoothstep(-0.1, 0.45, high)),
    im = referenceAttribute("instanceMatrix", "mat4") as unknown as {
      mul: (v: Node<"vec4">) => Node<"vec4">;
    },
    here = im.mul(vec4(0, 0, 0, 1)),
    scaleY = im.mul(vec4(0, 1, 0, 0)).xyz.length(),
    winter = logFrozen(),
    bob = mix(sin(now.time.mul(0.9).add(here.x.mul(0.13)).add(here.z.mul(0.09))), float(1), winter)
      .mul(winter.select(float(0.175), float(0.035)))
      .div(scaleY.max(0.01));
  return {
    look: "wood",
    pixel: vec3(shade, shade, shade) as unknown as ReturnType<typeof vec3>,
    shape: () => ({ at: positionGeometry.add(vec3(0, bob, 0)), up: normalGeometry }),
  };
});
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
export const lumber = (scene: THREE.Scene) => {
  const land = new THREE.Group(),
    river = new THREE.Group(),
    yards: { mesh: THREE.InstancedMesh; rails: THREE.Mesh | null }[] = [],
    stack = pile(WIDE, DEEP),
    rafts: THREE.Mesh[] = [],
    todo = [...data.piles];
  land.visible = river.visible = false;
  scene.add(land, river);
  const crown = keepOut(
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
    void crown(drawnShape(...yards.map(({ mesh }) => mesh)));
    ready = true;
  };
  return {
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
