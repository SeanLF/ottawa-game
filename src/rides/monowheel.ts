import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { dark, dress, figure } from "../player/figure";
import { strain, type Wheels } from "../player/move.ts";
import type { About } from "./board";
import { nodded } from "./knock.ts";
import { soft, tinted } from "./parts";
import { away, type Loose, loose } from "./runaway.ts";
import { years } from "../you/who";

const R = 0.148,
  TYRE = 0.168,
  PAD = 0.18,
  WOOD = 0xb07a42,
  RUBBER = 0x1d1f20,
  METAL = 0x3c4a46,
  GRIP = 0x23302b,
  CORAL = 0xe0703f,
  BLEND = 0.1,
  REBOUND = 6.5;
const wheel = (): THREE.BufferGeometry => {
  const h = TYRE / 2,
    tread = [
      [0, 0.062],
      [-h * 0.5, 0.062],
      [-h * 0.82, 0.075],
      [-h, 0.1],
      [-h, 0.126],
      [-h * 0.8, 0.142],
      [-h * 0.46, R],
      [-h * 0.42, R - 0.006],
      [-h * 0.36, R],
      [h * 0.36, R],
      [h * 0.42, R - 0.006],
      [h * 0.46, R],
      [h * 0.8, 0.142],
      [h, 0.126],
      [h, 0.1],
      [h * 0.82, 0.075],
      [h * 0.5, 0.062],
      [0, 0.062],
    ].map(([y, r]) => new THREE.Vector2(r, y));
  const parts = [
    tinted(new THREE.LatheGeometry(tread, 40), RUBBER),
    tinted(new THREE.CylinderGeometry(0.074, 0.074, TYRE * 0.7, 28), CORAL),
    tinted(new THREE.CylinderGeometry(0.026, 0.026, TYRE * 0.98, 16), METAL),
  ];
  for (let k = 0; k < 5; k += 1)
    for (const s of [-1, 1]) {
      const a = (k / 5) * Math.PI * 2;
      parts.push(
        tinted(
          new THREE.CylinderGeometry(0.013, 0.013, 0.012, 10).translate(
            Math.cos(a) * 0.05,
            s * TYRE * 0.355,
            Math.sin(a) * 0.05,
          ),
          0xf2e3c4,
        ),
      );
    }
  return mergeGeometries(parts).rotateX(Math.PI / 2);
};
const frame = (): THREE.BufferGeometry => {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(
      tinted(soft(0.74, 0.05, 0.022, 0.01).translate(0, 0.142, s * 0.108), METAL),
      tinted(soft(0.24, 0.026, 0.262, 0.012).translate(s * 0.272, PAD - 0.022, 0), WOOD),
      tinted(soft(0.215, 0.008, 0.236, 0.003).translate(s * 0.27, PAD - 0.005, 0), GRIP),
    );
    parts.push(
      tinted(
        soft(0.07, 0.06, 0.25, 0.026)
          .rotateZ(s * 0.32)
          .translate(s * 0.405, PAD - 0.018, 0),
        CORAL,
      ),
      tinted(soft(0.2, 0.045, 0.19, 0.018).translate(s * 0.265, 0.128, 0), METAL),
    );
  }
  const arch = new THREE.CylinderGeometry(R + 0.022, R + 0.022, TYRE + 0.05, 22, 1, true, Math.PI - 0.95, 1.9).rotateX(
      Math.PI / 2,
    ),
    inner = arch.clone(),
    I = inner.index;
  if (I)
    for (let k = 0; k < I.count; k += 3) {
      const a = I.getX(k);
      I.setX(k, I.getX(k + 1));
      I.setX(k + 1, a);
    }
  for (const g of [arch, inner]) parts.push(tinted(g.translate(0, R, 0), WOOD));
  return mergeGeometries(parts);
};
export const monowheel = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { limit } = row;
  if (!limit) throw new Error(`${row.label} has no limit`);
  const get = (): Promise<About & { poses: string; fall: readonly [number, number, number, number] }> =>
    fetch("/models/folk/me-monowheel.json").then((r) => {
      if (!r.ok) throw new Error(`me-monowheel.json ${r.status}`);
      return r.json();
    });
  const {
      id,
      poses,
      bones,
      frames,
      board: { first, leans, rushes },
      fall,
    } = await get(),
    floor = { value: 0 },
    me = await figure(id, bones, frames, floor, poses, false, true, false, "ride"),
    more = { uFloor: floor },
    all = new THREE.Group(),
    body = new THREE.Group(),
    spun = new THREE.Group(),
    under = new THREE.Group();
  const lit = () =>
      dress(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }),
        false,
        more,
        false,
      ),
    round = wheel(),
    base = frame();
  for (const [g, into] of [
    [round, spun],
    [base, body],
  ] as const) {
    const solid = new THREE.Mesh(g, lit()),
      shade = new THREE.Mesh(g, dress(dark(), true, more, false));
    solid.receiveShadow = shade.receiveShadow = true;
    into.add(solid, shade);
  }
  const front = new THREE.MeshBasicMaterial({ color: 0xffedc4 }),
    back = new THREE.MeshBasicMaterial({ color: 0xff3a22 });
  for (const [s, m] of [
    [1, front],
    [-1, back],
  ] as const)
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.17).translate(s * 0.437, PAD - 0.028, 0), m));
  spun.position.y = R;
  body.position.y = spun.position.y;
  for (const o of body.children) o.position.y = -R;
  under.add(body, spun);
  all.name = "monowheel";
  all.visible = false;
  all.add(me.whole, under);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0),
    within = (v: number, most: number) => Math.max(0, Math.min(most, ((v + 1) / 2) * most));
  let rush = 0,
    was = 0,
    turned = 0,
    own: Loose | null = null,
    x = 0,
    y = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) {
      own = null;
      return;
    }
    if (dt) {
      rush += (Math.max(-1, Math.min(1, (p.ahead - was) / dt / row.push)) - rush) * (1 - Math.exp(-5 * dt));
      was = p.ahead;
    }
    const t = uni.uT.value,
      near = strain(limit, p.ahead),
      since = p.down ? limit.down - p.down : 0,
      c = Math.cos(p.face),
      s = Math.sin(p.face);
    if (!p.down) own = null;
    else if (!own) {
      const v = p.jolt ? -REBOUND : limit.throw;
      own = loose(p.x, p.y, c * v, s * v);
    }
    if (own && dt) away(own, since, p, dt);
    floor.value = p.z;
    all.scale.setScalar(years().size);
    all.position.set(p.x, p.z, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face);
    const ox = own ? own.x - p.x : 0,
      oy = own ? own.y - p.y : 0,
      moved = own ? Math.hypot(own.x - x, own.y - y) * (since > 1.5 ? 1 : 0.4) : p.ahead * dt;
    x = own?.x ?? p.x;
    y = own?.y ?? p.y;
    turned -= moved / R;
    spun.rotation.z = turned;
    under.position.set(ox * c + oy * s, own?.high ?? 0, ox * s - oy * c);
    under.rotation.set(own ? 0 : p.lean * 0.55, 0, 0);
    body.rotation.z = own
      ? own.pitch
      : -nodded(row.knock, p.nod).tip - rush * 0.1 + near * (0.07 + 0.035 * Math.sin(t * 31));
    const lean = within(p.lean / row.lean + Math.sin(t * 1.1) * 0.08, leans - 1),
      push = within(rush + Math.sin(t * 0.7 + 1) * 0.1, rushes - 1),
      low = Math.min(rushes - 2, Math.floor(push)),
      stance = (k: number) => [first + (low + k) * leans, leans, 0, 0] as const;
    if (!p.down) {
      me.whole.position.y = PAD;
      me.play(stance(0), lean, stance(1), lean, push - low);
      return;
    }
    const mix = Math.min(1, since / BLEND, p.down / BLEND);
    me.whole.position.y = PAD * (1 - mix);
    me.play(stance(0), lean, fall, Math.min(fall[1] - 1.001, since * fall[2]), mix);
  };
};
