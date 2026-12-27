import * as THREE from "three";
import {
  ApplyCollision,
  ApplyForce,
  AxisAngleGenerator,
  BatchedRenderer,
  Bezier,
  type Behavior,
  ColorOverLife,
  ColorRange,
  ConeEmitter,
  ConstantValue,
  type EmissionState,
  Gradient,
  IntervalValue,
  LimitSpeedOverLife,
  Matrix4,
  ParticleSystem,
  PiecewiseBezier,
  type ParticleSystemParameters,
  Quaternion,
  RandomQuatGenerator,
  RenderMode,
  Rotation3DOverLife,
  SizeOverLife,
  Vector3,
  Vector4,
} from "three.quarks";
import { uni } from "../../core/core";
import { clouds } from "../../traffic/plume";
import type { Triple } from "./gun";

const LONGEST = 1.7,
  DARK = 0.3,
  TRACE = 240,
  DOWN = new Vector3(0, -1, 0),
  AHEAD = new Vector3(0, 0, 1);
/** The torn clouds of the snow blower as white with a soft edge. */
const torn = (): THREE.DataTexture => {
  const from = clouds(),
    { data, width, height } = from.image as { data: Uint8Array; width: number; height: number },
    out = new Uint8Array(width * height * 4).fill(255);
  for (let k = 0; k < width * height; k += 1) out[k * 4 + 3] = data[k];
  from.dispose();
  return picture(out, width, height);
};
const dot = (): THREE.DataTexture => {
  const N = 32,
    out = new Uint8Array(N * N * 4).fill(255);
  for (let y = 0; y < N; y += 1)
    for (let x = 0; x < N; x += 1) {
      const r = Math.hypot(((x + 0.5) / N) * 2 - 1, ((y + 0.5) / N) * 2 - 1),
        k = (y * N + x) * 4,
        v = Math.round(255 * Math.max(0, 1 - r) ** 1.6);
      out[k] = out[k + 1] = out[k + 2] = v;
    }
  return picture(out, N, N);
};
const picture = (data: Uint8Array<ArrayBuffer>, wide: number, high: number): THREE.DataTexture =>
  Object.assign(new THREE.DataTexture(data, wide, high), {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
const curve = (a: number, b: number, c: number, d: number) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
/** Everything that flies when a weapon is fired or something is hit: three.quarks moves and draws it, here stand only the kinds. Places are east, north, up. */
export const sparks = (
  scene: THREE.Scene,
  ground: (x: number, y: number) => number,
  /** It can also show something blow up. */ blows = false,
) => {
  const all = new BatchedRenderer(),
    place = new Matrix4(),
    turn = new Quaternion(),
    way = new Vector3(),
    at = new Vector3(),
    one = new Vector3(1, 1, 1),
    tone = new Vector4(),
    systems: ParticleSystem[] = [],
    owned: { dispose: () => void }[] = [];
  const floor = { chips: 0, shell: 0 };
  let last = -9;
  const lands = (what: keyof typeof floor) => ({
    resolve: (p: Vector3, normal: Vector3): boolean => {
      if (p.y > floor[what] + 0.006) return false;
      p.y = floor[what] + 0.007;
      normal.set(0, 1, 0);
      return true;
    },
  });
  const falls = (g = 9.8): Behavior => new ApplyForce(DOWN, new ConstantValue(g));
  const kind = (
    more: Omit<ParticleSystemParameters, "looping" | "worldSpace" | "onlyUsedByOther"> & { material: THREE.Material },
    wide: number,
  ) => {
    const shape = new ConeEmitter({ radius: 0.004, angle: wide }),
      system = new ParticleSystem({
        looping: true,
        duration: 1,
        worldSpace: true,
        onlyUsedByOther: true,
        shape,
        emissionOverTime: new ConstantValue(0),
        startColor: new ColorRange(new Vector4(1, 1, 1, 1), new Vector4(1, 1, 1, 1)),
        renderOrder: 19,
        ...more,
      });
    const state: EmissionState = {
      burstIndex: 0,
      burstWaveIndex: 0,
      burstParticleIndex: 0,
      burstParticleCount: 0,
      isBursting: false,
      time: 0,
      waitEmiting: 0,
      travelDistance: 0,
    };
    systems.push(system);
    owned.push(more.material);
    all.addSystem(system);
    all.add(system.emitter);
    /** Lets `many` go from a place, along a way. */
    return (from: Triple, [x, y, z]: Triple, many: number, light: Vector4, dark = light): void => {
      if (many < 1) return;
      const range = system.startColor as ColorRange;
      range.a.copy(light);
      range.b.copy(dark);
      place.compose(
        at.set(from[0], from[2], -from[1]),
        turn.setFromUnitVectors(AHEAD, way.set(x, z, -y).normalize()),
        one,
      );
      state.waitEmiting = many;
      system.emit(0, state, place);
      last = uni.uT.value;
    };
  };
  const white = new Vector3(1, 1, 1),
    fades = new ColorOverLife(
      new Gradient(
        [
          [white, 0],
          [white, 1],
        ],
        [
          [0.5, 0],
          [1, 0.1],
          [0.45, 0.45],
          [0, 1],
        ],
      ),
    );
  const basic = (more: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...more });
  const soft = torn(),
    glow = dot(),
    chip = new THREE.TetrahedronGeometry(1),
    casing = new THREE.CylinderGeometry(0.0038, 0.0042, 0.016, 7).rotateX(Math.PI / 2);
  owned.push(soft, glow, chip, casing);
  const smoke = kind(
    {
      renderMode: RenderMode.BillBoard,
      material: basic({ map: soft }),
      uTileCount: 2,
      vTileCount: 2,
      startTileIndex: new IntervalValue(0, 3.99),
      startLife: new IntervalValue(0.45, 1.1),
      startSpeed: new IntervalValue(0.3, 2.2),
      startSize: new IntervalValue(0.05, 0.11),
      startRotation: new IntervalValue(0, 6.28),
      behaviors: [
        new SizeOverLife(curve(0.8, 2.6, 3.8, 4.4)),
        new LimitSpeedOverLife(curve(0.2, 0.18, 0.15, 0.12), 0.34),
        new ApplyForce(new Vector3(0.3, 1, 0), new ConstantValue(0.35)),
        fades,
      ],
    },
    0.32,
  );
  const dust = kind(
    {
      renderMode: RenderMode.BillBoard,
      material: basic({ map: soft }),
      uTileCount: 2,
      vTileCount: 2,
      startTileIndex: new IntervalValue(0, 3.99),
      startLife: new IntervalValue(0.35, 0.95),
      startSpeed: new IntervalValue(0.4, 2.6),
      startSize: new IntervalValue(0.14, 0.3),
      startRotation: new IntervalValue(0, 6.28),
      behaviors: [
        new SizeOverLife(curve(0.6, 2, 2.8, 3.2)),
        new LimitSpeedOverLife(curve(0.16, 0.14, 0.12, 0.1), 0.38),
        falls(0.5),
        fades,
      ],
    },
    0.7,
  );
  const chips = kind(
    {
      renderMode: RenderMode.Mesh,
      instancingGeometry: chip,
      material: basic({ transparent: false, depthWrite: true }),
      startLife: new IntervalValue(0.5, 1.3),
      startSpeed: new IntervalValue(1.2, 5),
      startSize: new IntervalValue(0.008, 0.026),
      startRotation: new RandomQuatGenerator(),
      behaviors: [
        falls(),
        new ApplyCollision(lands("chips"), 0.32),
        new Rotation3DOverLife(new AxisAngleGenerator(new Vector3(0.6, 0.5, 0.6), new IntervalValue(-9, 9))),
        new SizeOverLife(curve(1, 1, 1, 0)),
      ],
    },
    0.95,
  );
  const glints = kind(
    {
      renderMode: RenderMode.StretchedBillBoard,
      rendererEmitterSettings: { speedFactor: 0.018, lengthFactor: 0 },
      material: basic({ map: glow, blending: THREE.AdditiveBlending }),
      startLife: new IntervalValue(0.12, 0.42),
      startSpeed: new IntervalValue(3, 11),
      startSize: new IntervalValue(0.014, 0.034),
      behaviors: [falls(), new ApplyCollision(lands("chips"), 0.4), new SizeOverLife(curve(1, 0.9, 0.5, 0))],
    },
    1,
  );
  const shells = kind(
    {
      renderMode: RenderMode.Mesh,
      instancingGeometry: casing,
      material: basic({ transparent: false, depthWrite: true }),
      startLife: new ConstantValue(LONGEST),
      startSpeed: new IntervalValue(1.7, 2.4),
      startSize: new ConstantValue(1),
      startRotation: new RandomQuatGenerator(),
      behaviors: [
        falls(),
        new ApplyCollision(lands("shell"), 0.42),
        new Rotation3DOverLife(
          new AxisAngleGenerator(new Vector3(0.2, 1, 0.35).normalize(), new IntervalValue(12, 22)),
        ),
        new SizeOverLife(curve(1, 1, 1, 0.8)),
      ],
    },
    0.16,
  );
  const pace = new IntervalValue(14, 24),
    throws = kind(
      {
        renderMode: RenderMode.Mesh,
        instancingGeometry: chip,
        material: basic({ transparent: false, depthWrite: true }),
        startLife: new IntervalValue(0.4, 0.8),
        startSpeed: pace,
        startSize: new IntervalValue(0.006, 0.012),
        startRotation: new RandomQuatGenerator(),
        behaviors: [falls(5)],
      },
      0.07,
    );
  const flies = new ConstantValue(0.05),
    trace = kind(
      {
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.011, lengthFactor: 0 },
        material: basic({ map: glow, blending: THREE.AdditiveBlending }),
        startLife: flies,
        startSpeed: new ConstantValue(TRACE),
        startSize: new ConstantValue(0.045),
      },
      0,
    );
  const lit = (r: number, g: number, b: number, a: number, warm = 0): Vector4 => {
    const k = 1 - (1 - DARK) * uni.uNight.value * (1 - warm);
    return tone.set(r * k, g * k, b * k, a).clone();
  };
  const billow = blows
    ? kind(
        {
          renderMode: RenderMode.BillBoard,
          material: basic({ map: soft }),
          uTileCount: 2,
          vTileCount: 2,
          startTileIndex: new IntervalValue(0, 3.99),
          startLife: new IntervalValue(0.8, LONGEST),
          startSpeed: new IntervalValue(0.8, 6),
          startSize: new IntervalValue(0.7, 1.5),
          startRotation: new IntervalValue(0, 6.28),
          behaviors: [
            new SizeOverLife(curve(0.7, 1.7, 2.2, 2.5)),
            new LimitSpeedOverLife(curve(0.8, 0.5, 0.3, 0.2), 0.2),
            new ApplyForce(new Vector3(0.3, 1, 0), new ConstantValue(0.9)),
            fades,
          ],
        },
        1.4,
      )
    : null;
  const fire = blows
    ? kind(
        {
          renderMode: RenderMode.BillBoard,
          material: basic({ map: soft, blending: THREE.AdditiveBlending }),
          uTileCount: 2,
          vTileCount: 2,
          startTileIndex: new IntervalValue(0, 3.99),
          startLife: new IntervalValue(0.16, 0.42),
          startSpeed: new IntervalValue(1, 8),
          startSize: new IntervalValue(0.8, 1.7),
          startRotation: new IntervalValue(0, 6.28),
          behaviors: [new SizeOverLife(curve(0.6, 1.6, 1.8, 1.2)), fades],
        },
        1.4,
      )
    : null;
  all.renderOrder = 19;
  scene.add(all);
  return {
    all,
    /** Where the next chips come down. */
    over: (x: number, y: number): void => {
      floor.chips = ground(x, y);
    },
    /** The smoke at the muzzle; the first cloud is lit by the flash. */
    smoke: (from: Triple, to: Triple, many: number, thick = 0.34): void => {
      smoke(from, to, many, lit(0.9, 0.84, 0.76, thick, 0.5), lit(0.62, 0.63, 0.66, thick * 0.6, 0.15));
    },
    shell: (from: Triple, to: Triple): void => {
      floor.shell = ground(from[0], from[1]);
      shells(from, to, 1, lit(0.72, 0.5, 0.19, 1));
    },
    trace: (from: Triple, to: Triple, far: number): void => {
      flies.value = Math.max(0.02, far / TRACE);
      trace(from, to, 1, new Vector4(1, 0.84, 0.55, 0.85));
    },
    /** A stone, or a handful of seeds, on its way: `fast` in metres a second. */
    throws: (from: Triple, to: Triple, [r, g, b]: Triple, many: number, fast: number): void => {
      pace.a = fast * 0.75;
      pace.b = fast * 1.15;
      throws(from, to, many, lit(r, g, b, 1), lit(r * 0.6, g * 0.6, b * 0.6, 1));
    },
    chips: (from: Triple, to: Triple, [r, g, b]: Triple, many: number): void => {
      chips(from, to, many, lit(r, g, b, 1), lit(r * 0.6, g * 0.6, b * 0.6, 1));
    },
    dust: (from: Triple, to: Triple, [r, g, b]: Triple, many: number, thick = 0.72): void => {
      dust(from, to, many, lit(r, g, b, thick), lit(r * 0.85, g * 0.85, b * 0.85, thick * 0.6));
    },
    glints: (from: Triple, to: Triple, many: number): void => {
      glints(from, to, many, new Vector4(1, 0.86, 0.5, 1), new Vector4(1, 0.5, 0.18, 1));
    },
    /** Fire, a cloud, earth and splinters, all at once. */
    blast: (from: Triple): void => {
      const up: Triple = [0, 0, 1];
      billow?.(from, up, 26, lit(0.36, 0.34, 0.32, 0.85), lit(0.2, 0.19, 0.18, 0.7));
      fire?.(from, up, 22, new Vector4(1, 0.72, 0.32, 1), new Vector4(1, 0.36, 0.08, 1));
      glints(from, up, 60, new Vector4(1, 0.86, 0.5, 1), new Vector4(1, 0.5, 0.18, 1));
      chips(from, up, 40, lit(0.3, 0.27, 0.23, 1), lit(0.16, 0.15, 0.14, 1));
    },
    step: (dt: number): void => {
      const lives = uni.uT.value - last < LONGEST + 0.2;
      if (lives || all.visible) all.update(dt);
      all.visible = lives;
    },
    stow: (): void => {
      scene.remove(all);
      for (const s of systems) {
        all.deleteSystem(s);
        s.dispose();
      }
      for (const o of owned) o.dispose();
    },
  };
};
