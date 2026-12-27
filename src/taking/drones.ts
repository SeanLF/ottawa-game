import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { aside } from "./chase.ts";
import { me, uni } from "../core/core";
import { solid } from "../fly/parts";
import type { View } from "../games";
import type { Body, Part } from "../games/zombies/gun.ts";
import { sounds } from "../games/sounds";
import { sirens } from "../player/calls";
import { covered as covers } from "../player/cover.ts";
import { crouched } from "../player/crouch.ts";
import { rod, soft, tinted } from "../rides/parts";
import { recorded } from "../sound/recorded";
import { signals } from "../street/signals";
import { downed, type Flyer, type Him, hunted, NONE, type Top } from "./hunt.ts";
import { LEAF } from "./livery.ts";

const WHITE = 0xe9ebec,
  COAL = 0x23262a,
  STEEL = 0x8b9197,
  RED = 0xc1272d,
  BLUE = 0x1f4fb8,
  ARM = 0.62,
  ROTOR = 0.27,
  CORNERS = [1, 3, 5, 7].map((k) => (k * Math.PI) / 4),
  LAMPS: [number, number, number][] = [
    [0.02, 0.2, 0.09],
    [0.02, 0.2, -0.09],
  ],
  EYE = -0.17,
  SPINS = 46,
  TIPS = 0.012,
  TUMBLES = 5,
  SCATTERS = 0.5,
  BEAM = 0.13,
  /** Farther than this over the ground there is no pool of light under him. */ LOW = 4,
  SWEEPS = 0.7,
  HALF = 0.5,
  JUMPS = 400,
  /** Half of what a body is high, so that a shot at the middle of it counts. */ MIDDLE = 0.78,
  BROAD = 2;
/** The plain maple leaf of the flag, so many metres high, facing z. */
const leaf = (tall: number): THREE.BufferGeometry => {
  const s = tall / 19,
    half = LEAF.map(([a, b]) => new THREE.Vector2(a * s, (11.5 - b) * s));
  return tinted(
    new THREE.ShapeGeometry(
      new THREE.Shape([
        ...half,
        ...half
          .slice(1, -1)
          .reverse()
          .map(({ x, y }) => new THREE.Vector2(-x, y)),
      ]),
    ),
    RED,
  );
};
const hull = (): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(soft(0.62, 0.17, 0.34, 0.07), WHITE),
    tinted(soft(0.44, 0.07, 0.24, 0.03).translate(0, -0.09, 0), COAL),
    tinted(soft(0.12, 0.05, 0.3, 0.02).translate(0.02, 0.1, 0), COAL),
    tinted(soft(0.08, 0.055, 0.1, 0.02).translate(0.02, 0.135, 0.09), RED),
    tinted(soft(0.08, 0.055, 0.1, 0.02).translate(0.02, 0.135, -0.09), BLUE),
    leaf(0.13).translate(-0.17, 0.005, 0.172),
    leaf(0.13).rotateY(Math.PI).translate(-0.17, 0.005, -0.172),
    leaf(0.17)
      .rotateX(-Math.PI / 2)
      .rotateY(-Math.PI / 2)
      .translate(-0.17, 0.087, 0),
    rod([0.16, -0.1, 0], [0.16, EYE, 0], 0.018, STEEL),
    tinted(new THREE.SphereGeometry(0.062, 20, 14).translate(0.18, EYE - 0.02, 0), COAL),
    tinted(
      new THREE.CylinderGeometry(0.034, 0.034, 0.02, 20).rotateZ(Math.PI / 2).translate(0.24, EYE - 0.02, 0),
      0x3d5a78,
    ),
    ...[-1, 1].flatMap((side) => [
      rod([0.12, -0.08, side * 0.12], [0.12, -0.3, side * 0.22], 0.012, COAL),
      rod([-0.14, -0.08, side * 0.12], [-0.14, -0.3, side * 0.22], 0.012, COAL),
      rod([0.24, -0.3, side * 0.22], [-0.24, -0.3, side * 0.22], 0.014, COAL),
    ]),
  ]);
const arm = (): THREE.BufferGeometry =>
  mergeGeometries([
    rod([0.2, 0, 0], [ARM, 0.03, 0], 0.022, COAL),
    tinted(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 18).translate(ARM, 0.05, 0), STEEL),
    rod([ARM, 0.09, 0], [ARM, 0.125, 0], 0.012, COAL),
  ]);
const blades = (): THREE.BufferGeometry =>
  mergeGeometries(
    [0, Math.PI].map((a) =>
      tinted(
        new THREE.BoxGeometry(ROTOR * 0.95, 0.006, 0.034)
          .rotateX(0.22)
          .translate(ROTOR * 0.5, 0, 0)
          .rotateY(a),
        COAL,
      ),
    ),
  );
/** Light in the air, brightest at its lens, and the pool of it on the ground. */
export const glow = (fragment: string): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -12,
    uniforms: { uNight: uni.uNight },
    vertexShader:
      "varying vec3 p; varying float faces; void main() { p = position; vec4 v = modelViewMatrix * vec4(position, 1.0); faces = abs(dot(normalize(normalMatrix * normal), normalize(v.xyz))); gl_Position = projectionMatrix * v; }",
    fragmentShader: `uniform float uNight; varying vec3 p; varying float faces; void main() { float a = ${fragment}; gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * a * uNight, 1.0); }`,
  });
interface Unit {
  whole: THREE.Group;
  body: THREE.Group;
  arms: THREE.Group[];
  spins: THREE.Mesh[];
  blurs: THREE.Mesh[];
  floor: THREE.IUniform<number>;
  beam: THREE.Mesh;
  pool: THREE.Mesh;
}
/** How a police drone looks: white with a red leaf, four arms, red and blue on its back, and a lamp under it at night. */
const looks = (scene: THREE.Scene) => {
  const parts = {
    hull: hull(),
    arm: arm(),
    blades: blades(),
    disc: new THREE.CircleGeometry(ROTOR, 28).rotateX(-Math.PI / 2),
    cone: new THREE.CylinderGeometry(0.03, 1, 1, 36, 1, true).translate(0, -0.5, 0),
    pool: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }),
    blur = new THREE.MeshBasicMaterial({
      color: 0x30343a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    light = glow("pow(1.0 + p.y, 1.5) * pow(faces, 1.4) * 0.5"),
    spot = glow("pow(max(0.0, 1.0 - length(p.xz)), 0.8) * 0.5");
  const units: Unit[] = [],
    lamps = signals(scene),
    place = new THREE.Matrix4(),
    down = new THREE.Vector3(0, -1, 0),
    way = new THREE.Vector3();
  const make = (): Unit => {
    const whole = new THREE.Group(),
      floor = { value: 0 },
      body = solid(parts.hull, floor, { roughness: 0.45 }),
      spins: THREE.Mesh[] = [],
      blurs: THREE.Mesh[] = [],
      beam = new THREE.Mesh(parts.cone, light),
      pool = new THREE.Mesh(parts.pool, spot);
    const arms = CORNERS.map((a) => {
      const g = new THREE.Group(),
        spin = new THREE.Mesh(parts.blades, paint),
        round = new THREE.Mesh(parts.disc, blur);
      for (const m of [spin, round]) m.position.set(ARM, 0.125, 0);
      g.add(new THREE.Mesh(parts.arm, paint), spin, round);
      g.rotation.y = a;
      spins.push(spin);
      blurs.push(round);
      return g;
    });
    for (const m of [beam, pool]) {
      m.frustumCulled = false;
      m.renderOrder = 12;
      m.visible = false;
    }
    whole.name = "police drone";
    whole.rotation.order = "YZX";
    whole.add(body, ...arms);
    whole.visible = false;
    scene.add(whole, beam, pool);
    const one = { whole, body, arms, spins, blurs, floor, beam, pool };
    units.push(one);
    return one;
  };
  const first = make();
  return {
    all: [first.whole, first.beam, first.pool],
    draw: (all: readonly Flyer[], aim: Him, top: Top, t: number): void => {
      lamps.begin();
      while (units.length < all.length) make();
      units.forEach((u, k) => {
        const d = all[k],
          on = d !== undefined,
          night = uni.uNight.value > 0.05 && on && d.fell === null && !d.home;
        u.whole.visible = on;
        u.beam.visible = night;
        u.pool.visible = false;
        if (!on) return;
        const c = Math.cos(d.face),
          s = Math.sin(d.face),
          fell = d.fell === null ? 0 : (d.lies ?? t) - d.fell,
          since = d.lies === null ? 0 : t - d.lies,
          apart = Math.min(1, since / 0.22),
          low = top(d.x, d.y);
        u.floor.value = low;
        u.whole.position.set(d.x, d.z + (d.lies === null ? 0 : 0.14), -d.y);
        u.whole.rotation.set(
          d.fell === null
            ? Math.max(-0.4, Math.min(0.4, (d.vx * s - d.vy * c) * TIPS))
            : d.lies === null
              ? fell * TUMBLES
              : 0.4,
          d.face,
          d.fell === null
            ? -Math.max(-0.4, Math.min(0.4, (d.vx * c + d.vy * s) * TIPS))
            : d.lies === null
              ? fell * TUMBLES * 0.7
              : 0.16,
        );
        u.arms.forEach((a, n) => {
          const by = CORNERS[n],
            out = apart * SCATTERS * (0.6 + ((d.id + n * 3) % 5) * 0.2);
          a.position.set(Math.cos(by) * out, -apart * 0.1, -Math.sin(by) * out);
          a.rotation.y = by + apart * (n - 1.5) * 0.7;
        });
        for (const m of u.spins) m.rotation.y = d.fell === null ? t * SPINS : fell * 6;
        for (const m of u.blurs) m.visible = d.fell === null;
        if (d.fell === null && !d.home) lamps.siren(place.makeRotationY(d.face).setPosition(d.x, d.z, -d.y), LAMPS);
        if (!night) return;
        const at = d.sees
            ? { x: aim.x, y: aim.y }
            : {
                x: d.x + c * 6 + Math.cos(t * SWEEPS + d.id * 2) * 7,
                y: d.y + s * 6 + Math.sin(t * SWEEPS + d.id * 2) * 7,
              },
          foot = d.sees ? aim.z : top(at.x, at.y),
          long = Math.hypot(at.x - d.x, at.y - d.y, foot - d.z) || 1,
          ground = top(at.x, at.y);
        u.beam.position.set(d.x, d.z + EYE, -d.y);
        u.beam.quaternion.setFromUnitVectors(down, way.set(at.x - d.x, foot - d.z - EYE, d.y - at.y).normalize());
        u.beam.scale.set(long * BEAM, long, long * BEAM);
        u.pool.visible = foot - ground < LOW;
        u.pool.position.set(at.x, ground + 0.06, -at.y);
        u.pool.scale.setScalar(long * BEAM * 1.15);
      });
      lamps.end();
    },
  };
};
export interface Over {
  seen: boolean;
  hits: Part[];
  arrows: number[];
  spots: readonly { x: number; y: number }[];
}
const QUIET: Over = { seen: false, hits: [], arrows: [], spots: [] };
/** The drones of the police, for whoever thinks that nobody can follow him in the air. They are built with the first one. */
export const drones = (view: View | null, top: Top, sound: { shot: (way: { left: number; far: number }) => void }) => {
  const { say, wants } = recorded(sounds()),
    { sound: siren, each } = sirens["police-suv"],
    was = { x: 0, y: 0, vx: 0, vy: 0 };
  let hunt = NONE,
    made: ReturnType<typeof looks> | null = null,
    asked = false,
    wailed = -99;
  const heard = (d: { x: number; y: number; z: number }, z: number) => ({
    left: Math.sin(Math.atan2(d.y - me.y, d.x - me.x) - me.look),
    far: Math.hypot(d.x - me.x, d.y - me.y, d.z - z),
  });
  const load = (scene: THREE.Scene): void => {
    asked = true;
    const now = looks(scene);
    (view?.warm(now.all) ?? Promise.resolve())
      .then(() => {
        made = now;
      })
      .catch((e: unknown) => {
        made = now;
        console.warn("drones came cold", String(e));
      });
  };
  return {
    /** `leaves` is 0 wherever they do not come. */
    step: (
      dt: number,
      { z, leaves, covered, seen: noticed = 1 }: Pick<Him, "z" | "leaves" | "covered" | "seen">,
    ): Over => {
      const t = uni.uT.value,
        vx = dt ? (me.x - was.x) / dt : 0,
        vy = dt ? (me.y - was.y) / dt : 0,
        far = Math.hypot(vx, vy) > JUMPS;
      Object.assign(was, {
        x: me.x,
        y: me.y,
        vx: far ? 0 : was.vx + (vx - was.vx) * (1 - Math.exp(-8 * dt)),
        vy: far ? 0 : was.vy + (vy - was.vy) * (1 - Math.exp(-8 * dt)),
      });
      if (!leaves && !hunt.all.length) {
        hunt = { ...NONE, made: hunt.made };
        made?.draw([], { ...was, z, leaves, lift: me.lift, covered }, top, t);
        return QUIET;
      }
      if (!asked && view && hunt.up !== null) {
        load(view.scene);
        wants(siren, "dent");
      }
      const him: Him = {
          ...was,
          z,
          leaves,
          lift: me.lift,
          covered,
          seen: noticed,
          hit: crouched().hit,
          hides: (from, part) => covers([from.x, from.y, from.z], part),
        },
        next = hunted(hunt, him, top, t, dt, Math.random),
        there = next.hunt.all.filter((d) => d.fell === null && !d.home);
      hunt = next.hunt;
      made?.draw(hunt.all, him, top, t);
      for (const d of next.fired) sound.shot(heard(d, z));
      for (const d of next.broke) say("dent", heard(d, z));
      const near = there.map((d) => heard(d, z)).sort((a, b) => a.far - b.far)[0];
      if (near && t - wailed > each) {
        wailed = t;
        say(siren, near);
      }
      return {
        seen: next.seen,
        hits: next.hits,
        arrows: there
          .filter((d) => d.sees)
          .map((d) => aside(me, me.look, d, HALF))
          .filter((a) => a !== null),
        spots: there,
      };
    },
    /** What a shot or a blow can meet. */
    bodies: (): (Body & { flyer: number })[] =>
      hunt.all
        .filter((d) => d.fell === null)
        .map((d) => ({ flyer: d.id, x: d.x, y: d.y, z: d.z - MIDDLE, face: d.face, size: 1, wide: BROAD })),
    down: (id: number, way: { x: number; y: number }, push: number): void => {
      hunt = downed(hunt, id, way, push, uni.uT.value);
    },
  };
};
