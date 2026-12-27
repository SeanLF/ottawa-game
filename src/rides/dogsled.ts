import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Drawer } from "../player/cycle";
import { type Act as Clip, dark, dress, figure } from "../player/figure";
import type { Wheels } from "../player/move.ts";
import { sledDogs } from "./dogs";
import { dust } from "./dust";
import { along, doing, dogAt, type Spot } from "./gangline.ts";
import { nodded } from "./knock.ts";
import { soft, tinted } from "./parts";
import { trail } from "./trail";

type Act = "stand" | "ride" | "curve" | "kick" | "brake";
interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  acts: Record<Act, Clip>;
}
const ASH = 0xb98a56,
  OAK = 0x8d6238,
  HIDE = 0x4a3424,
  CANVAS = 0xa9864f,
  WOOL = 0x2f6468,
  STEEL = 0x7e878b,
  ROPE = 0x7c2f28;
const GAUGE = 0.24,
  DECK = 0.105,
  FRONT = 2.32,
  HITCH = 0.36,
  ROOT = 0.45,
  FADE = 0.3,
  KICKS = 3,
  COATS = [0x45484c, 0x26272a, 0x68452f, 0x55575a, 0x857a6c, 0x323437];
const bent = (points: readonly (readonly [number, number, number])[], thick: number, tone: number, bits = 28) =>
  tinted(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(...p)),
        false,
        "centripetal",
      ),
      bits,
      thick,
      7,
    ),
    tone,
  );
/** A basket sled of bent ash, lashed with hide: x ahead, y up, 0 where he stands. */
const sled = (): THREE.BufferGeometry => {
  const parts: THREE.BufferGeometry[] = [],
    posts = [0.34, 0.98, 1.62];
  for (const s of [-1, 1]) {
    const z = s * GAUGE;
    parts.push(
      bent(
        [
          [-0.62, 0.035, z],
          [0, 0.03, z],
          [1.2, 0.03, z],
          [1.95, 0.045, z],
          [2.22, 0.16, z],
          [2.34, 0.4, z * 0.96],
        ],
        0.021,
        ASH,
        40,
      ),
      tinted(soft(0.46, 0.022, 0.075, 0.008).translate(-0.02, 0.078, z), HIDE),
      tinted(soft(0.5, 0.05, 0.03, 0.01).translate(-0.02, 0.05, z), ASH),
    );
    posts.forEach((x, k) => {
      const top = [0.86, 0.6, 0.5][k];
      parts.push(
        bent(
          [
            [x, 0.04, z],
            [x - 0.02, 0.27, z * 0.96],
            [x + 0.01, top, z * 0.98],
          ],
          0.015,
          OAK,
          8,
        ),
      );
      for (const y of [0.06, 0.27, top - 0.02])
        parts.push(
          tinted(
            new THREE.CylinderGeometry(0.026, 0.026, 0.045, 9).translate(
              x - (y > 0.2 && y < 0.4 ? 0.02 : 0),
              y,
              y > 0.2 && y < 0.4 ? z * 0.96 : z,
            ),
            HIDE,
          ),
        );
    });
    parts.push(
      bent(
        [
          [0.3, 0.88, z * 0.98],
          [0.98, 0.6, z],
          [1.62, 0.5, z],
          [2.34, 0.4, z * 0.96],
        ],
        0.014,
        ASH,
      ),
    );
  }
  parts.push(
    bent(
      [
        [0.3, 0.3, -GAUGE],
        [0.29, 0.75, -GAUGE],
        [0.35, 1.04, -GAUGE * 0.86],
        [0.38, 1.115, -GAUGE * 0.4],
        [0.38, 1.125, 0],
        [0.38, 1.115, GAUGE * 0.4],
        [0.35, 1.04, GAUGE * 0.86],
        [0.29, 0.75, GAUGE],
        [0.3, 0.3, GAUGE],
      ],
      0.0165,
      ASH,
      48,
    ),
  );
  for (const s of [-1, 1])
    parts.push(
      bent(
        [
          [0.375, 1.118, s * 0.09],
          [0.38, 1.125, s * 0.16],
          [0.365, 1.09, s * 0.2],
        ],
        0.0215,
        HIDE,
        10,
      ),
    );
  parts.push(
    bent(
      [
        [2.3, 0.4, -GAUGE * 0.96],
        [2.46, 0.4, -GAUGE * 0.7],
        [2.55, 0.4, 0],
        [2.46, 0.4, GAUGE * 0.7],
        [2.3, 0.4, GAUGE * 0.96],
      ],
      0.02,
      ASH,
    ),
  );
  for (const x of posts) parts.push(tinted(soft(0.03, 0.03, GAUGE * 2, 0.01).translate(x - 0.02, 0.265, 0), OAK));
  for (let k = -2; k <= 2; k += 1)
    parts.push(tinted(soft(1.86, 0.012, 0.066, 0.005).translate(1.25, 0.288, k * 0.09), ASH));
  parts.push(
    tinted(soft(1.36, 0.25, 0.41, 0.1).translate(1.14, 0.42, 0), CANVAS),
    tinted(new THREE.CylinderGeometry(0.095, 0.095, 0.4, 20).rotateX(Math.PI / 2).translate(1.62, 0.6, 0), WOOL),
    tinted(new THREE.CylinderGeometry(0.03, 0.03, 0.404, 12).rotateX(Math.PI / 2).translate(1.62, 0.6, 0), 0xd6c59a),
  );
  for (const x of [0.72, 1.18, 1.62])
    parts.push(
      tinted(soft(0.028, 0.256 + (x > 1.5 ? 0.17 : 0), 0.418, 0.1).translate(x, 0.423 + (x > 1.5 ? 0.08 : 0), 0), HIDE),
    );
  return mergeGeometries(parts);
};
const brake = () =>
  mergeGeometries([
    bent(
      [
        [0.3, 0.02, -GAUGE * 0.62],
        [-0.16, 0, -GAUGE * 0.62],
        [-0.2, 0, 0],
        [-0.16, 0, GAUGE * 0.62],
        [0.3, 0.02, GAUGE * 0.62],
      ],
      0.013,
      OAK,
    ),
    ...[-1, 1].map((s) =>
      tinted(new THREE.ConeGeometry(0.014, 0.075, 8).rotateX(Math.PI).translate(-0.19, -0.035, s * 0.07), STEEL),
    ),
  ]);
export const dogsled = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { team } = row;
  if (!team) throw new Error(`${row.label} has no team`);
  const { id, poses, bones, frames, acts }: About = await fetch("/models/folk/me-sled.json").then((r) => {
    if (!r.ok) throw new Error(`me-sled.json ${r.status}`);
    return r.json();
  });
  const floor = { value: 0 },
    many = team.pairs * 2,
    [me, dogs] = await Promise.all([
      figure(id, bones, frames, floor, poses, false, false, false, "real"),
      sledDogs(COATS.slice(0, many)),
    ]),
    all = new THREE.Group(),
    body = new THREE.Group(),
    more = { uFloor: floor },
    lit = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), false, more, false),
    cast = dress(dark(), true, more, false);
  const pair = (g: THREE.BufferGeometry): THREE.Group => {
    const both = new THREE.Group();
    for (const m of [lit, cast]) {
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      both.add(mesh);
    }
    return both;
  };
  const claw = pair(brake()),
    runners = trail(scene, 2, 0.05, 0.4, "runner"),
    paws = trail(scene, 2, 0.34, 0.4, "paws", "0.75 * smoothstep(0.50, 0.62, noise2(vSpot * 8.0))"),
    snow = dust(scene);
  const ropes = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 6),
    new THREE.MeshStandardMaterial({ color: ROPE, roughness: 0.9 }),
    12 + many * 2 + 2,
  );
  ropes.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nploughed = 1.0;",
    );
  };
  ropes.material.customProgramCacheKey = () => "gangline";
  Object.assign(ropes, { frustumCulled: false, receiveShadow: true });
  me.whole.position.y = DECK;
  body.add(pair(sled()), claw, me.whole);
  all.name = "dogsled";
  all.visible = false;
  all.add(body, dogs.whole, ropes);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(1, 0, 0),
    side = new THREE.Vector3(0, 0, 1),
    lean = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    way = new THREE.Vector3(),
    mid = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    thin = new THREE.Vector3(),
    m = new THREE.Matrix4(),
    heights = Array.from({ length: many }, () => NaN),
    fronts = Array.from({ length: many }, () => new THREE.Vector3()),
    backs = Array.from({ length: many }, () => new THREE.Vector3());
  let still = 0,
    share = 1,
    now: Act = "stand",
    old: Act = "stand",
    mix = 0,
    at = 0,
    was = 0,
    press = 0,
    spray = 0,
    pitch = 0,
    hurry = 0,
    used = 0;
  const rope = (thick: number): void => {
    way.subVectors(to, from);
    const long = way.length();
    turn.setFromUnitVectors(up, way.divideScalar(long || 1));
    ropes.setMatrixAt(
      used,
      m.compose(mid.addVectors(from, to).multiplyScalar(0.5), turn, thin.set(thick, long, thick)),
    );
    used += 1;
  };
  return (dt, p) => {
    all.visible = p !== null;
    snow.step();
    runners.step();
    paws.step();
    if (!p) {
      heights.fill(NaN);
      still = 0;
      return;
    }
    const speed = Math.abs(p.ahead),
      home: Spot = { x: p.x, y: p.y, face: p.face },
      c = Math.cos(p.face),
      s = Math.sin(p.face),
      ease = (rate: number) => 1 - Math.exp(-rate * dt);
    still = speed > 0.3 ? 0 : still + dt;
    share += (p.line - share) * ease(5);
    if (dt) hurry += ((p.ahead - was) / dt - hurry) * ease(5);
    was = p.ahead;
    const next: Act =
      p.stop > 0.4
        ? "brake"
        : speed < 0.25
          ? "stand"
          : hurry > 0.5 && speed < KICKS
            ? "kick"
            : Math.abs(p.lean) > row.lean * 0.3
              ? "curve"
              : "ride";
    if (next !== now) {
      old = now;
      now = next;
      mix = 1 - mix * 0.5;
    }
    mix = Math.max(0, mix - dt / FADE);
    at += dt;
    const spot = (a: Act) =>
        a === "curve" ? 1 + THREE.MathUtils.clamp(-p.lean / row.lean, -1, 1) : (at * acts[a][2]) % acts[a][1],
      k = mix * mix * (3 - 2 * mix);
    const rise = (p.under(p.x + c * 1.9, p.y + s * 1.9) - p.under(p.x - c * 0.3, p.y - s * 0.3)) / 2.2,
      { tip, lift } = nodded(row.knock, p.nod);
    pitch += (Math.atan(THREE.MathUtils.clamp(rise, -0.5, 0.5)) - pitch) * (dt ? ease(9) : 1);
    floor.value = p.z;
    body.position.set(p.x, p.z + lift + (speed > 0.5 ? Math.sin(at * 13) * 0.004 * Math.min(1, speed / 6) : 0), -p.y);
    body.quaternion
      .setFromAxisAngle(up, p.face)
      .multiply(dive.setFromAxisAngle(side, pitch - tip))
      .multiply(lean.setFromAxisAngle(ahead, p.lean * 0.22));
    me.play(acts[now], spot(now), acts[old], spot(old), k);
    press += (p.stop - press) * ease(12);
    claw.position.y = 0.135 - 0.085 * press;
    for (let d = 0; d < many; d += 1) {
      const q = dogAt(home, p.bend, team, share, d),
        pace = speed * (1 + p.bend * (d % 2 ? 1 : -1) * team.side),
        wander = speed > 0.3 ? Math.sin(at * (1.1 + d * 0.17) + d * 2) * 0.05 : 0,
        x = q.x - Math.sin(q.face) * wander,
        y = q.y + Math.cos(q.face) * wander,
        cx = Math.cos(q.face),
        cy = Math.sin(q.face),
        z = p.under(x, y),
        slope = THREE.MathUtils.clamp(
          (p.under(x + cx * 0.3, y + cy * 0.3) - p.under(x - cx * 0.3, y - cy * 0.3)) / 0.6,
          -0.5,
          0.5,
        ),
        act = doing(pace, still, d),
        big = 1 + (((d * 5) % 6) - 2.5) * 0.018;
      heights[d] = Number.isNaN(heights[d]) || !dt ? z : heights[d] + (z - heights[d]) * ease(14);
      dogs.put(d, x, y, heights[d], q.face, slope, big, act, pace, dt);
      const low = act === "lie" ? 0.24 : 0;
      fronts[d].set(x + cx * 0.33, heights[d] + 0.5 - low + slope * 0.33, -(y + cy * 0.33));
      backs[d].set(x - cx * 0.2, heights[d] + ROOT - low - slope * 0.2, -(y - cy * 0.2));
      if (d < 2) paws.draw(d, x, y, z, speed > 0.4);
      if (speed > 2.5 && Math.random() < dt * speed * 1.1)
        snow.throw(
          x - cx * 0.2,
          y - cy * 0.2,
          z + 0.03,
          cx * speed * 0.35 + (Math.random() - 0.5),
          cy * speed * 0.35 + (Math.random() - 0.5),
          0.6 + Math.random() * 1.1,
          0.4 + Math.random() * 0.4,
        );
    }
    dogs.done();
    used = 0;
    const last = team.first + (team.pairs - 1) * team.apart * share + 0.1,
      bits = 12,
      line = (d: number, out: THREE.Vector3) => {
        const q = along(home, p.bend, d);
        return out.set(q.x, p.under(q.x, q.y) + HITCH + (still > 9 ? -0.12 * Math.min(1, (still - 9) / 6) : 0), -q.y);
      };
    line(FRONT, from).setY(p.z + HITCH);
    for (let b = 1; b <= bits; b += 1) {
      line(FRONT + ((last - FRONT) * b) / bits, to);
      rope(0.0085);
      from.copy(to);
    }
    for (let d = 0; d < many; d += 1) {
      const own = team.first + Math.floor(d / 2) * team.apart * share;
      line(Math.max(FRONT + 0.1, own - 1.05), from);
      to.copy(backs[d]);
      rope(0.0065);
      line(own + 0.28, from);
      to.copy(fronts[d]);
      rope(0.005);
    }
    for (const e of [-1, 1]) {
      from.set(p.x + c * 1.7 - s * e * GAUGE, p.z + 0.27, -(p.y + s * 1.7 + c * e * GAUGE));
      line(FRONT, to).setY(p.z + HITCH);
      rope(0.0085);
    }
    ropes.instanceMatrix.needsUpdate = true;
    [-1, 1].forEach((e, n) => {
      runners.draw(n, p.x - s * e * GAUGE - c * 0.5, p.y + c * e * GAUGE - s * 0.5, p.z, speed > 0.3);
    });
    spray += speed > 1.5 ? dt * (press > 0.5 ? 190 : speed * 2.4) : 0;
    for (; spray >= 1; spray -= 1) {
      const e = press > 0.5 ? (Math.random() - 0.5) * 0.7 : Math.random() < 0.5 ? -1 : 1,
        r = Math.random;
      snow.throw(
        p.x - c * 0.35 - s * e * GAUGE,
        p.y - s * 0.35 + c * e * GAUGE,
        p.z + 0.03,
        c * speed * (0.25 + r() * 0.4) - s * e * r() * 1.5,
        s * speed * (0.25 + r() * 0.4) + c * e * r() * 1.5,
        0.3 + r() * (press > 0.5 ? 1.9 : 1),
        0.5 + r() * 0.6,
      );
    }
  };
};
