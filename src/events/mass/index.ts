import * as THREE from "three";
import { NodeMaterial } from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  positionGeometry,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, onChip, patch } from "../../core/core";
import { sheet as sheetOf } from "../../people/closet";
import { sendRows } from "../../draw/rows";
import plan from "./areas.json";
import { type Bar, barriers } from "./bars";
import { spare, tablet } from "../../detail/settings";
import { now } from "../../draw/blocks/now.ts";
import { aside, BODIES, type Guest, LEAST, LOW, muchAt, ROOM, STEP, stepOf, unpacked } from "./look.ts";
import { BODY, COLOUR, HEAD, PAINT } from "./people.glsl.ts";

const HOME = "/models/feasts",
  FIGURES = "figures-2",
  PLACES = "places-2",
  STRIDE = 4;
const PLAINER = spare ? tablet.crowdPlainer : [5, 24, 66],
  WHOLE = spare ? tablet.crowdWhole : 1e9,
  FARTHEST = 1500,
  ROUND = 14,
  STEADY = 1.5;
const RING = spare ? tablet.crowdRing : 9,
  REAL = spare ? tablet.crowdReal : 80,
  BESIDE = spare ? tablet.crowdBeside : 7,
  AHEAD = 1.2,
  MOST = 90,
  LOOKS = 0.2,
  BACK = 1,
  SIDE = 0.45,
  FINER = 48;
export interface Close extends Guest {
  seed: number;
  body: string;
  x: number;
  y: number;
  z: number;
}
interface Square {
  x: number;
  y: number;
  z: number;
  area: number;
  at: number;
  many: number[];
  level: number;
  far: number;
  part: number;
}
interface Shape {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  who: THREE.InstancedBufferAttribute;
}
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const asideAt = (p: V2, from: V2): V2 => {
  const d = p.sub(from) as unknown as V2,
    far = d.length() as F,
    keep = far.greaterThanEqual(ROOM).or(far.lessThan(0.0001)),
    moved = from.add(d.mul(float(LEAST).add(far.mul(1 - LEAST / ROOM))).div(far.max(1e-4))) as unknown as V2;
  return keep.select(p, moved) as V2;
};
const shadeOf = (own: { uFrom: { value: THREE.Vector2 }; uHim: { value: THREE.Vector4 } }): NodeMaterial => {
  const who = attribute<"vec4">("who", "vec4"),
    from = uniform(own.uFrom.value) as unknown as V2,
    him = uniform(own.uHim.value) as unknown as V4,
    p0 = from.add(who.xy.mul(float(STEP))) as unknown as V2,
    ground = float(LOW).add(who.z.mul(0.01)) as F,
    far1 = p0.sub(him.xy).length() as F,
    real = far1.lessThan(him.w),
    beside = asideAt(p0, him.xy as unknown as V2),
    cam = vec2(cameraPosition.x, cameraPosition.z.negate()) as unknown as V2,
    low = cameraPosition.y.sub(ground).sub(1.6).abs().lessThan(1.6),
    at = low.select(asideAt(beside, cam), beside) as V2,
    plane = positionGeometry.xz as unknown as V2,
    outP = plane.mul(2) as V2,
    world = vec3(at.x, ground, at.y.negate()) as V3,
    far2 = smoothstep(18, 70, cameraPosition.sub(world).length()) as F,
    wide = float(1.15).add(far2.mul(0.75)) as F,
    where = vec3(
      at.x.add(plane.x.mul(wide)).sub(0.12),
      ground.add(0.03),
      at.y.negate().add(plane.y.mul(wide)).sub(0.14),
    ) as V3,
    clip = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(where, 1))) as V4,
    corner = real.select(vec4(0, 0, 2, 1), clip) as V4,
    vP = varying(outP) as V2,
    vFar = varying(far2) as F,
    rgb = vec3(0.045, 0.008, 0.007).mul(vFar).mul(float(1).sub(now.night)) as V3,
    alpha = float(0.5)
      .add(vFar.mul(0.35))
      .mul(float(1).sub(now.night.mul(0.5)))
      .mul(float(1).sub(smoothstep(0.25, 1, vP.length()))) as F;
  return Object.assign(new NodeMaterial(), {
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
    fog: false,
    vertexNode: corner,
    fragmentNode: vec4(rgb, alpha),
  });
};
const NAMES = {
  position: "position",
  _one: "one",
  _two: "two",
  _claps: "claps",
  _both: "both",
  _films: "films",
  _flat: "bent",
  _spot: "spot",
  _rest: "rest",
  _dye: "dye",
} as const;
export const mass = async (scene: THREE.Object3D, camera: THREE.PerspectiveCamera) => {
  const [table, figures, sheet] = await Promise.all([
    fetch(`${HOME}/${PLACES}.bin`).then((r) => {
      if (!r.ok) throw new Error(`${PLACES} ${r.status}`);
      return r.arrayBuffer();
    }),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${HOME}/${FIGURES}.glb`),
    new THREE.TextureLoader().loadAsync(`${HOME}/${FIGURES}.webp`),
  ]);
  Object.assign(sheet, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 });
  const long = new DataView(table).getUint32(0, true),
    { from, cells, bars } = JSON.parse(new TextDecoder().decode(new Uint8Array(table, 4, long))) as {
      from: [number, number];
      cells: number[][];
      bars: Bar[];
    },
    rows = new Uint16Array(table, 4 + long),
    total = rows.length / STRIDE;
  const squares: Square[] = cells.map(([x, y, z, area, at, ...many]) => ({
      x,
      y,
      z,
      area,
      at,
      many,
      level: -1,
      far: 0,
      part: 1,
    })),
    whole = BODIES.map((_, b) => squares.reduce((n, s) => n + s.many[b], 0));
  const own = {
    uFrom: { value: new THREE.Vector2(...from) },
    uHim: { value: new THREE.Vector4() },
    uShow: { value: new THREE.Vector3() },
    uCheer: { value: 0 },
    uWhole: { value: WHOLE },
  };
  const paint = (map: THREE.Texture, ...how: string[]): THREE.Material => {
      const m = patch(
        new THREE.MeshStandardMaterial({ roughness: 0.86, side: THREE.DoubleSide }),
        `crowd ${how.join(" ")}`,
        HEAD,
        BODY,
        PAINT,
        { map_fragment: COLOUR },
        { ...own, uSheet: { value: map } },
      );
      m.defines = { ...m.defines, ...Object.fromEntries(how.map((d) => [d, ""])) };
      return m;
    },
    fine = paint(sheet, "FINE"),
    plain = paint(sheet),
    finest = (await Promise.all(BODIES.map((id) => sheetOf(id)))).map((own) => paint(own, "FINE", "CLOSE"));
  const group = new THREE.Group(),
    add = (
      geometry: THREE.InstancedBufferGeometry,
      material: THREE.Material,
      most: number,
      name: string,
      floats = false,
    ): Shape => {
      const who = new THREE.InstancedBufferAttribute(
          floats ? new Float32Array(most * STRIDE) : new Uint16Array(most * STRIDE),
          STRIDE,
        ).setUsage(THREE.DynamicDrawUsage),
        mesh = Object.assign(new THREE.Mesh(geometry.setAttribute("who", who), material), {
          frustumCulled: false,
          visible: false,
          name,
        });
      geometry.instanceCount = 0;
      group.add(mesh);
      return { mesh, who };
    };
  const [nearest, ...shapes] = [0, 1, 2, 3, 4].map((level) =>
    BODIES.map((_, b) => {
      const made = figures.scene.getObjectByName(`${b}-${level}`) as THREE.Mesh,
        geometry = new THREE.InstancedBufferGeometry();
      for (const [had, name] of Object.entries(NAMES)) geometry.setAttribute(name, made.geometry.getAttribute(had));
      geometry.setAttribute("normal", made.geometry.getAttribute("_flat"));
      const shape = add(
        geometry.setIndex(made.geometry.getIndex()),
        level === 0 ? finest[b] : level < 3 ? fine : plain,
        level === 0 ? MOST : whole[b],
        `crowd ${level}`,
      );
      shape.mesh.receiveShadow = true;
      return shape;
    }),
  );
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    spots = add(
      new THREE.InstancedBufferGeometry()
        .setAttribute("position", flat.getAttribute("position"))
        .setIndex(flat.getIndex()),
      shadeOf(own),
      total,
      "crowd shade",
      true,
    );
  spots.mesh.renderOrder = 3;
  group.add(barriers(bars));
  group.visible = false;
  await onChip()
    ?.compileAsync(group, camera, scene as THREE.Scene)
    .catch(() => null);
  scene.add(group);
  const view = new THREE.Frustum(),
    eye = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), ROUND),
    shares = plan.areas.map(() => 0),
    people = new Map<number, Close>();
  let looked = -LOOKS,
    close: { k: number; x: number; y: number; far: number }[] = [],
    seen: Square[] = [],
    drawn = 0,
    ring = 0;
  const send = ({ mesh, who }: Shape, many: number): void => {
    mesh.geometry.instanceCount = many;
    mesh.visible = many > 0;
    if (many) sendRows(who, many);
  };
  const shown = (s: Square, b: number): number => Math.ceil(s.many[b] * shares[s.area]),
    drawnOf = (s: Square, b: number): number => Math.ceil(shown(s, b) * s.part);
  const looks = (fresh: boolean): boolean => {
    let changed = fresh;
    view.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of squares) {
      ball.center.set(s.x, s.z + 1, -s.y);
      s.far = ball.center.distanceTo(camera.position);
      const near = Math.max(0, s.far - ROUND),
        wanted =
          s.far > FARTHEST || !shares[s.area] || !view.intersectsSphere(ball)
            ? -1
            : PLAINER.filter((d) => near > d).length,
        level =
          wanted < 0 ||
          s.level < 0 ||
          wanted === s.level ||
          Math.abs(near - PLAINER[Math.min(wanted, s.level)]) > STEADY
            ? wanted
            : s.level;
      const part = level < 0 ? s.part : stepOf(near, WHOLE, s.part);
      if (level !== s.level || part !== s.part) {
        s.level = level;
        s.part = part;
        changed = true;
      }
    }
    return changed;
  };
  const writes = (): void => {
    seen = squares.filter((s) => s.level >= 0).sort((a, b) => a.far - b.far);
    drawn = 0;
    const counts = shapes.map((all) => all.map(() => 0));
    let shades = 0;
    for (const s of seen) {
      let at = s.at;
      for (let b = 0; b < BODIES.length; b += 1) {
        const many = drawnOf(s, b),
          mine = rows.subarray(at * STRIDE, (at + many) * STRIDE);
        shapes[s.level][b].who.array.set(mine, counts[s.level][b] * STRIDE);
        counts[s.level][b] += many;
        spots.who.array.set(mine, shades * STRIDE);
        shades += many;
        at += s.many[b];
      }
    }
    drawn = shades;
    shapes.forEach((all, level) => {
      all.forEach((shape, b) => {
        send(shape, counts[level][b]);
      });
    });
    send(spots, shades);
  };
  const nears = (): number => {
    close = [];
    for (const s of squares) {
      if (Math.hypot(s.x - me.x, s.y - me.y) > RING + AHEAD + ROUND || !shares[s.area]) continue;
      let at = s.at;
      for (let b = 0; b < BODIES.length; b += 1) {
        for (let k = at; k < at + shown(s, b); k += 1) {
          const x = from[0] + rows[k * STRIDE] * STEP,
            y = from[1] + rows[k * STRIDE + 1] * STEP,
            far = Math.hypot(x - me.x, y - me.y);
          if (far < RING + AHEAD) {
            close.push({ k, x, y, far });
            if (!people.has(k))
              people.set(k, {
                ...unpacked(rows[k * STRIDE + 3]),
                seed: k % 4096,
                body: BODIES[b],
                x,
                y,
                z: LOW + rows[k * STRIDE + 2] / 100,
              });
          }
        }
        at += s.many[b];
      }
    }
    close.sort((a, b) => a.far - b.far);
    if (people.size > MOST * BODIES.length) {
      const kept = new Set(close.map(({ k }) => k));
      for (const k of people.keys()) if (!kept.has(k)) people.delete(k);
    }
    const counts = nearest.map(() => 0);
    for (const { k, far } of close) {
      if (far < ring - AHEAD) continue;
      const b = BODIES.indexOf(people.get(k)!.body as (typeof BODIES)[number]);
      if (counts[b] < MOST) {
        nearest[b].who.array.set(rows.subarray(k * STRIDE, (k + 1) * STRIDE), counts[b] * STRIDE);
        counts[b] += 1;
      }
    }
    nearest.forEach((shape, b) => {
      send(shape, counts[b]);
    });
    return Math.min(BESIDE, close.filter(({ x, y }) => ahead(x, y))[REAL]?.far ?? BESIDE);
  };
  const ahead = (x: number, y: number): boolean => {
    const c = Math.cos(me.look),
      s = Math.sin(me.look),
      dx = x - camera.position.x + c * BACK,
      dy = y + camera.position.z + s * BACK;
    return dx * c + dy * s > SIDE * Math.hypot(dx, dy);
  };
  const none: readonly Close[] = [],
    real: Close[] = [];
  return {
    bars,
    stands: (): boolean => group.visible,
    step: (
      now: number,
      hour: number,
      due: boolean,
      above: { x: number; y: number; t: number } | null,
      folk: boolean,
    ): readonly Close[] => {
      let fresh = false;
      plan.areas.forEach(({ hours }, k) => {
        const share = due ? Math.round(muchAt(hours, hour) * FINER) / FINER : 0;
        if (share !== shares[k]) {
          shares[k] = share;
          fresh = true;
        }
      });
      group.visible = shares.some((v) => v > 0);
      if (!group.visible) return none;
      if (looks(fresh)) writes();
      const on = folk && me.lift < 3,
        him = own.uHim.value;
      if (on && (now - looked > LOOKS || now < looked || fresh)) {
        looked = now;
        ring = nears();
      }
      if (!on) for (const { mesh } of nearest) mesh.visible = false;
      him.set(me.x, me.y, on ? RING : 0, on ? ring : 0);
      own.uShow.value.set(above?.x ?? 0, above?.y ?? 0, above?.t ?? 0);
      own.uCheer.value += ((above ? 0.75 : 0.34) - own.uCheer.value) * 0.02;
      real.length = 0;
      if (!on) return none;
      const lens = { x: camera.position.x, y: -camera.position.z };
      for (const { k, x, y } of close) {
        if (Math.hypot(x - me.x, y - me.y) >= ring || !ahead(x, y)) continue;
        const p = people.get(k)!,
          put = aside(x, y, me),
          [px, py] = Math.abs(camera.position.y - p.z - 1.6) < 1.6 ? aside(...put, lens) : put;
        p.x = px;
        p.y = py;
        real.push(p);
      }
      return real;
    },
    count: () => ({ drawn, real: real.length, total }),
  };
};
