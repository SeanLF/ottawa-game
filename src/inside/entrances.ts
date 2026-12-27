import * as THREE from "three";
import { me, uni } from "../core/core";
import { sounds } from "../games/sounds.ts";
import { recorded } from "../sound/recorded.ts";
import { twin } from "../draw/twin";
import { letters, type Sign } from "./build";
import sizes from "./doors.json";
import { type Lane, type Lanes, outOf, spotOf } from "./lanes";
import type { Plan, Point, Segment } from "./plan";
import { Shell, type Tint } from "./shell";

interface Style {
  frame: Tint;
  post: number;
  bar: number;
  canopy: Tint;
  roof: Tint | null;
  deep: number;
}
const { front, open, tall } = sizes,
  STYLES: Style[] = [
    { frame: [0.045, 0.046, 0.05], post: 0.16, bar: 0.07, canopy: [0.075, 0.077, 0.08], roof: null, deep: 1.5 },
    {
      frame: [0.36, 0.215, 0.105],
      post: 0.26,
      bar: 0.11,
      canopy: [0.42, 0.26, 0.13],
      roof: [0.1, 0.17, 0.045],
      deep: 1.9,
    },
  ];
const BOARD = 0.44,
  SKIN = 0.05,
  LIP = 1.2,
  HEARD = 20;
const dreamt = (x: number, y: number): boolean => {
  const w = uni.uWave.value,
    near = w.z - Math.hypot(x - w.x, y - w.y) > 22;
  return w.w > 0.5 ? near : !near;
};
const leaf = (style: Style): Shell => {
  const s = new Shell(),
    side: Segment = [0, 0, open, 0],
    b = style.bar;
  for (const [a, c] of [
    [0, b],
    [open - b, open],
  ])
    s.box(side, 0.02, tall, 0.05, style.frame, a / open, c / open);
  s.box(side, 0.02, 0.16, 0.05, style.frame);
  s.box(side, tall - b, tall, 0.05, style.frame);
  return s;
};
const outside = (l: Lane, style: Style): Shell => {
  const { door, high } = l,
    { half, street } = door,
    s = new Shell(),
    out = front + 0.12,
    along = (a: number, b: number, o = out): Segment => [...spotOf(door, a, o), ...spotOf(door, b, o)];
  const post = (side: number, wide: number, top: number) =>
    s.box(along(side - wide / 2, side + wide / 2), street - 0.5, street + top, wide, style.frame);
  for (const k of [-1, 1]) {
    post(k * half, style.post, high);
    post(k * (open + style.bar / 2), style.bar, high);
    s.box(
      [...spotOf(door, k * half, -0.1), ...spotOf(door, k * half, front + 0.1)],
      street - 0.5,
      street + high,
      0.14,
      style.canopy,
    );
    s.box(along(k * open, k * half), street - 0.3, street + 0.12, 0.08, style.frame);
  }
  s.box(along(-half, half), street + tall, street + tall + style.bar, 0.1, style.frame);
  s.box(along(-half, half), street + high - style.bar, street + high, 0.12, style.frame);
  const cover = along(-half - 0.35, half + 0.35, front + LIP - style.deep / 2);
  s.box(cover, street + high, street + high + BOARD, style.deep, style.canopy);
  if (style.roof) s.box(cover, street + high + BOARD, street + high + BOARD + 0.16, style.deep - 0.16, style.roof);
  return s;
};
const panes = (l: Lane, at: number): Shell => {
  const { door, high } = l,
    s = new Shell(),
    { half, street } = door,
    pane = (a: number, b: number, low: number, top: number) =>
      s.wall([...spotOf(door, a, at), ...spotOf(door, b, at)], street + low, street + top, [1, 1, 1], false);
  pane(-half, -open, 0.1, high);
  pane(open, half, 0.1, high);
  pane(-open, open, tall, high);
  return s;
};

/** The street half of every door in both styles, and the sliding leaves. The leaves and panes hang in both worlds, because each world is drawn on its own. */
export const entrances = (outdoors: THREE.Scene, hall: THREE.Scene, plan: Plan, lanes: Lanes) => {
  const city = new THREE.Group();
  outdoors.add(city);
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
    clear = () =>
      new THREE.MeshStandardMaterial({
        color: 0xdfeaea,
        transparent: true,
        opacity: 0.14,
        roughness: 0.05,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      }),
    glassOut = clear(),
    glassIn = clear();
  const glow = new THREE.MeshStandardMaterial({
      color: 0xbfb09a,
      emissive: 0xffe2b8,
      emissiveIntensity: 0.4,
      side: THREE.DoubleSide,
    }),
    day = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    lit = new Shell(),
    bright = new Shell(),
    signs: Sign[] = [],
    fronts: { lane: Lane; looks: THREE.Mesh[] }[] = [];
  for (const l of lanes.all) {
    const { door, high } = l,
      whole = (o: number): Segment => [...spotOf(door, -door.half, o), ...spotOf(door, door.half, o)];
    lit.wall(whole(front - SKIN), door.street, door.street + high, [1, 1, 1], false);
    bright.wall(whole(front + SKIN), door.street, door.street + high, [1, 1, 1], false);
    const looks = STYLES.map((style) => {
      const m = outside(l, style).mesh(metal);
      m.castShadow = m.receiveShadow = true;
      city.add(m);
      return m;
    });
    fronts.push({ lane: l, looks });
    city.add(panes(l, front + 0.12).mesh(glassOut, 3));
    hall.add(panes(l, front - SKIN).mesh(glassIn, 3));
    signs.push({
      seg: whole(0),
      out: door.out,
      at: spotOf(door, 0, front + LIP),
      low: door.street + high,
      high: door.street + high + BOARD,
      room: 4,
      name: plan.name,
      kind: "door",
    });
  }
  city.add(lit.mesh(glow), letters(signs));
  const street = bright.mesh(day);
  hall.add(street);
  const count = lanes.all.length * 2,
    many = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
      const i = new THREE.InstancedMesh(g, twin(m), count);
      i.frustumCulled = false;
      i.renderOrder = order;
      return i;
    },
    sheet = new THREE.PlaneGeometry(open - 0.1, tall - 0.2).translate(open / 2, tall / 2 + 0.05, 0);
  const leaves = STYLES.map((style) => many(leaf(style).geometry(), metal)),
    outer = many(sheet, glassOut, 3),
    inner = many(sheet, glassIn, 3),
    wide = lanes.all.map(() => 0),
    worn = lanes.all.map(() => -1),
    basis = new THREE.Matrix4(),
    hidden = new THREE.Matrix4().makeScale(0, 0, 0),
    spot = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1);
  city.add(...leaves, outer);
  hall.add(inner);
  const place = (k: number, dream: number) => {
    const { door } = lanes.all[k];
    turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-door.out[0], door.out[1]));
    for (const s of [0, 1])
      for (const [mesh, o, shown] of [
        [leaves[0], front + 0.05, !dream],
        [leaves[1], front + 0.05, !!dream],
        [outer, front + 0.05, true],
        [inner, front - SKIN / 2, true],
      ] as const) {
        const [x, y]: Point = spotOf(door, (s ? 0 : -open) + (s ? 1 : -1) * wide[k] * (open - 0.12), o);
        mesh.setMatrixAt(k * 2 + s, shown ? basis.compose(spot.set(x, door.street, -y), turn, one) : hidden);
        mesh.instanceMatrix.needsUpdate = true;
      }
  };
  const glides = recorded(sounds());
  glides.wants("door slide");
  return {
    day,
    street,
    /** All of it that stands on the street. */ own: city,
    step: (dt: number, who: Iterable<{ x: number; y: number }>[], x: number, y: number, pace: number, may: boolean) => {
      lanes.all.forEach((l, k) => {
        const { door } = l,
          near = (px: number, py: number, room: number) =>
            Math.abs(px - door.at[0]) < room + 2 &&
            Math.abs(outOf(door, px, py) - front) < room &&
            Math.hypot(px - door.at[0], py - door.at[1]) < room + 1;
        let goal = near(x, y, Math.max(sizes.wake, pace * 1.1)) ? 1 : 0;
        if (!goal && Math.hypot(x - door.at[0], y - door.at[1]) < 60)
          for (const list of who) for (const p of list) if (near(p.x, p.y, 1.8)) goal = 1;
        if (!may) goal = 0;
        const next = Math.max(
            0,
            Math.min(1, wide[k] + Math.sign(goal - wide[k]) * Math.min(Math.abs(goal - wide[k]), dt / sizes.slide)),
          ),
          dream = dreamt(door.at[0], door.at[1]) ? 1 : 0;
        if (next === wide[k] && dream === worn[k]) return;
        if (!wide[k] && next && goal) {
          const dx = door.at[0] - x,
            dy = door.at[1] - y,
            far = Math.hypot(dx, dy);
          if (far < HEARD)
            glides.say("door slide", { left: far < 1 ? 0 : Math.sin(Math.atan2(dy, dx) - me.look), far });
        }
        wide[k] = next;
        if (dream !== worn[k]) {
          worn[k] = dream;
          fronts[k].looks.forEach((m, n) => {
            m.visible = n === dream;
          });
        }
        place(k, dream);
      });
    },
  };
};
