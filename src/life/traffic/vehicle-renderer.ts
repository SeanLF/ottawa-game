import * as THREE from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  attribute,
  batchColor,
  float,
  mix,
  mx_noise_float,
  mx_worley_noise_vec2,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  varying,
  varyingProperty,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { modelOf } from "../../base/asset-loading/binary.ts";
import type { Wheel } from "../../base/contracts/vehicles.ts";
import { climate } from "../../base/core/calendar.ts";
import { world } from "../../base/core/world-settings.ts";
import { drawnTall } from "../../base/drawing/geometry-height.ts";
import { shortNormals } from "../../base/drawing/normals.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { loadSnow, winterLoad } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { spare, tablet } from "../../base/quality/settings.ts";
import type { Drawn } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import { works } from "../../place/street/street-life/works.ts";
import { taken } from "../../play/player/current-vehicle.ts";
import { coated, coatRow } from "../../play/police/livery.ts";
import { battered, dented, harmUniform } from "../damage/dent-deformation.ts";
import { cracks, glazed, models, nearest } from "../damage/dents-and-panes.ts";
import frame from "../people/bake-bikes.json" with { type: "json" };
import { bendy, frontShift, hinge } from "../public-transport/articulation.ts";
import { busTake } from "../public-transport/bus-takeover.ts";
import cityKinds from "../public-transport/kinds.json" with { type: "json" };
import { livery } from "../public-transport/livery.ts";
import { aboutY, geared } from "./bike-geometry.ts";
import { shellFit } from "./detailed-car-rules.ts";
import { depthsOf, lensed } from "./headlight-lenses.ts";
import { placed } from "./instanced-wheels.ts";
import { AMBER, BRAKE, LAMP, markLamps } from "./lamp-roles.ts";
import type { Machine } from "./snow-plough.ts";
import { type Part, partsOf, resting, wheelGears, wheelParts } from "./wheel-parts.ts";

export interface Vehicle extends Machine {
  fallback?: { id: string; front: number; rear: number; wide: number; tall: number };
  file?: string;
  parts?: (Part | null)[];
  farParts?: (Part | null)[];
  wheels?: [x: number, y: number, z: number, r: number][];
  fit?: string;
  gear?: number;
  base?: number;
  drawn?: Drawn;
}
export interface Yard {
  list: Vehicle[];
  cars: THREE.BatchedMesh;
  shapeAt: number[];
  slots: number[];
  harm: ReturnType<typeof battered>;
}
const files = new Map<string, string>(
  Object.entries(frame.bikes).flatMap(([id, spec]) => ("file" in spec ? [[`bike-${id}`, spec.file] as const] : [])),
);
export const packed = (c: THREE.Color): number =>
  [c.r, c.g, c.b].reduce((all, v) => all * 256 + Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255), 0);
export const drive = (crank: number, raise: number): number =>
  (((crank % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) + Math.max(0, Math.round(raise * 100)) * 10;
export const laden = (turn: number, open: number, gone: number): number =>
  turn + 4 * (Math.round(open * 127) + 128 * Math.round(gone * 127));
const is = (a: Node<"float">, b: Node<"float">): Node<"float"> => step(a.sub(b).abs(), 0.1);
const working = (state: Node<"float">, kind: Node<"float">, x: Node<"float">): Node<"float"> => {
  const fault = state.lessThan(2).toFloat().mul(state.max(0).fract().mul(10).round()),
    behind = step(BRAKE, kind),
    side = step(0, x);
  return is(fault, side.add(1))
    .mul(behind.oneMinus())
    .add(is(fault, side.add(3)).mul(behind))
    .add(is(fault, behind.add(5)))
    .clamp(0, 1)
    .oneMinus();
};
const busInk = 160 / 255;
const stock = { tag: works.stock.tag, tint: new THREE.Color(works.stock.snow) };
const scuffed = (
  colour: Node<"vec3">,
  harm: Node<"vec3">,
  bodyAt: Node<"vec3">,
  body: Node<"float">,
  glass: Node<"float">,
) => {
  const hurt = harm.x.clamp(0, 1),
    crack = step(harm.z, -0.5),
    broken = step(0.5, harm.z),
    loose = step(0.5, harm.y),
    cells = mx_worley_noise_vec2(bodyAt.xy.mul(11)),
    web = smoothstep(0.02, 0.11, cells.y.sub(cells.x)).oneMinus(),
    grain = (at: Node<"vec2">) => mx_noise_float(at).mul(0.5).add(0.5),
    shards = step(
      harm.z.sub(1),
      grain(vec2(bodyAt.x.add(bodyAt.z).mul(17), 3))
        .mul(0.12)
        .add(0.015),
    ),
    streak = grain(vec2(bodyAt.y.mul(44).add(grain(bodyAt.xz.mul(6)).mul(2)), bodyAt.x.add(bodyAt.z).mul(2.6))),
    scrape = smoothstep(0, 0.09, streak.sub(1).add(hurt.mul(0.55))).mul(body),
    dent = mix(colour.mul(hurt.mul(mix(float(0.5), float(0.25), body)).oneMinus()), vec3(0.27, 0.28, 0.29), scrape),
    glassHurt = mix(mix(dent, vec3(0.028), loose), mix(colour, vec3(0.6, 0.64, 0.65), web.mul(0.7).add(0.14)), crack),
    roughHurt = mix(mix(scrape.max(hurt.mul(0.4)), float(1), loose), float(0.45), crack);
  return {
    pixel: mix(glassHurt, mix(vec3(0.012), vec3(0.46, 0.53, 0.52), shards), broken),
    rough: mix(
      mix(mix(float(0.7), float(0.3), body), float(0.06), glass),
      float(0.85),
      mix(roughHurt, mix(float(1), float(0.2), shards), broken),
    ),
  };
};
const paintwork = (lit: boolean, table: ReturnType<typeof harmUniform>, steerJoint: boolean) => {
  const onJoint = uniform(0).onRenderUpdate(() => taken.now?.joint ?? 0),
    winter = winterLoad(() => climate(world.get().month).season);
  return new Surface(
    "traffic coachwork",
    () => {
      const ink = attribute<"vec4">("color", "vec4"),
        gear = attribute<"vec4">("gear", "vec4"),
        joint = attribute<"float">("joint", "float"),
        bend = step(0.001, joint.abs()),
        worn = batchColor.x.lessThan(0),
        code = worn.select(batchColor.x.negate().sub(1), batchColor.x),
        paint = vec3(code.div(65536).floor(), code.mod(65536).div(256).floor(), code.mod(256)).div(255).pow(2),
        bits = varying(ink),
        kind = bits.a,
        body = step(kind.sub(0.5).abs(), 0.1),
        glass = step(kind.sub(0.25).abs(), 0.1),
        state = varying(vec3(coatRow(code, packed), bend, batchColor.w)),
        rest = varying(positionGeometry),
        bodyAt = varyingProperty("vec3", "trafficBody"),
        flank = varyingProperty("vec3", "trafficFlank"),
        harm = varyingProperty("vec3", "trafficHarm"),
        base = bits.rgb.mul(mix(vec3(1), varying(paint), body)),
        bus = livery(rest, mix(vec2(busTake.coach.front, busTake.coach.long), vec2(bendy.front, bendy.long), state.y)),
        bare = coated(base, state.x, bodyAt, flank.normalize(), bits.r, body),
        colour = loadSnow(mix(bare, bus, step(kind.sub(busInk).abs(), 0.001)), kind, bits.r, winter, stock),
        brake = mix(
          (lit ? state.z.mod(10) : state.z.add(0.02).floor()).clamp(0, 1),
          step(15, state.z),
          state.y.mul(steerJoint ? 0 : 1),
        ),
        dark = state.z
          .lessThan(-0.5)
          .or(lit ? state.z.mod(10).greaterThan(1.5) : state.y.greaterThan(0.5).and(state.z.greaterThanEqual(18))),
        light = dark
          .not()
          .and(harm.x.lessThanEqual(0.4))
          .toFloat()
          .mul(lit ? 1 : working(state.z, kind, bodyAt.x)),
        rear = now.night.mul(0.7).add(brake.mul(0.9)),
        front = now.night.mul(2.6).add(0.15),
        beacon = now.time.mul(4.2).add(2.4).sin().mul(0.5).add(0.5).pow(4).mul(1).add(0.3);
      return {
        look: "coachwork",
        tone: base,
        ...scuffed(colour, harm, bodyAt, body, glass),
        shine: body,
        panel: { at: bodyAt, up: flank },
        glow: vec3(1, 0.012, 0.008)
          .mul(step(BRAKE, kind))
          .mul(rear)
          .add(
            vec3(1, 0.92, 0.78)
              .mul(step(kind.sub(LAMP).abs(), 0.02))
              .mul(front),
          )
          .add(
            lit
              ? vec3(1, 0.36, 0.01)
                  .mul(step(kind.sub(AMBER).abs(), 0.02))
                  .mul(beacon)
              : vec3(0),
          )
          .mul(light),
        shape: () => {
          const placed = geared(
              { at: positionGeometry, up: normalGeometry },
              gear,
              batchColor,
              attribute<"float">("wheelRadius", "float"),
            ),
            turn = joint.max(0).mul(steerJoint ? onJoint : batchColor.w.mod(3).sub(1.2)),
            pin = vec3(0, 0, hinge),
            at = aboutY(placed.at.sub(pin), turn).add(pin).toVar(),
            up = aboutY(placed.up, turn).toVar(),
            damage = dented(at, gear, table, worn);
          bodyAt.assign(at);
          flank.assign(up);
          harm.assign(damage.hurt);
          return { at: damage.at, up };
        },
      };
    },
    THREE.DoubleSide,
  );
};
export const flat = (
  scene: THREE.Group,
  parts: (Part | null)[],
  busShift?: number,
  section?: "front" | "rear",
  wheels: readonly (Wheel | null)[] = [],
): THREE.BufferGeometry => {
  const { source, out } = placed(scene, [
      ["position", 3],
      ["normal", 3],
      ["color", 4],
    ]),
    count = out.getAttribute("position").count,
    own = source.getAttribute("_part");
  const { gear, radius } = wheelGears(out.getAttribute("position"), own, parts, wheels, out.getIndex()?.array ?? null);
  const joint = new Float32Array(count);
  if (busShift !== undefined) {
    const shift = busShift,
      color = out.getAttribute("color");
    out.translate(0, 0, shift);
    for (let k = 0; k < count; k += 1) {
      const code = Math.round(own.getX(k)),
        mark = Math.round(color.getW(k) * 255);
      if (section) joint[k] = section === "front" ? -1 : code === 5 ? own.getY(k) || -1 : 1;
      if (code === 1 || code === 2) {
        gear.set([code, own.getW(k), own.getY(k), own.getZ(k) + shift], k * 4);
        radius[k] = own.getY(k);
      }
      if (mark === 128) color.setW(k, busInk);
      if (mark === 32 || mark === 80 || mark === 64) {
        const dark = mark === 64 ? 0.06 : 0.015;
        color.setXYZW(k, dark, dark * 1.1, dark * 1.2, mark === 64 ? 64 / 255 : 0);
      }
    }
  }
  return out
    .setAttribute("gear", new THREE.BufferAttribute(gear, 4))
    .setAttribute("joint", new THREE.BufferAttribute(joint, 1))
    .setAttribute("wheelRadius", new THREE.BufferAttribute(radius, 1));
};
const fitFallback = (body: THREE.BufferGeometry, row: Vehicle): THREE.BufferGeometry => {
  if (!row.fallback) return body;
  const { x, y, z, shift } = shellFit(row.fallback, row),
    gear = body.getAttribute("gear"),
    radius = body.getAttribute("wheelRadius");
  body.scale(x, y, z).translate(0, 0, shift);
  for (let k = 0; k < gear.count; k += 1) {
    const code = gear.getX(k);
    if (code !== 1 && code !== 2) continue;
    gear.setXYZW(k, code, gear.getY(k) * x, gear.getZ(k) * y, gear.getW(k) * z + shift);
    radius.setX(k, radius.getX(k) * y);
  }
  return body;
};
const inked = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(
      Uint8Array.from(g.getAttribute("color").array, (v) => Math.round(v * 255)),
      4,
      true,
    ),
  );
const nearOf =
  (shapeAt: readonly number[]) =>
  (kind: number): number =>
    shapeAt[kind * 2];
export const garage = async (
  scene: THREE.Scene,
  loader: GLTFLoader,
  all: Vehicle[],
  most: number,
  lit: boolean,
): Promise<Yard> => {
  const farOnly = spare && tablet.farVehiclesOnly,
    levels = farOnly ? ["far"] : ["near", "far"];
  const load = async (name: string, level: string) =>
    (await modelOf(loader, `/models/rides/${name}-${level}.glb?4`)).scene;
  const plain = await Promise.all(
    all.flatMap((c) =>
      levels.map(async (level) => {
        if (c.id === bendy.id) {
          const ids = cityKinds.bendy.sections,
            [front, rear] = await Promise.all(ids.map((id) => load(id, level)));
          return inked(
            mergeGeometries([
              markLamps(flat(front, [], frontShift, "front"), ids[0], "road"),
              markLamps(flat(rear, [], hinge, "rear"), ids[1], "road"),
            ]),
          );
        }
        const shift = c.id === busTake.coach.id ? busTake.coach.front - cityKinds.bus.front : undefined;
        const parts = (level === "far" && c.farParts) || partsOf(c);
        const name = c.file ?? files.get(c.id) ?? c.id,
          body = flat(await load(name, level), parts, shift, undefined, wheelParts({ parts, wheels: c.wheels }));
        const source = c.fallback?.id ?? c.id;
        markLamps(body, source, "road");
        const lamped = c.id === busTake.coach.id ? body : lensed(body, source, depthsOf(source, `${name}-${level}`));
        return inked(fitFallback(lamped, c));
      }),
    ),
  );
  const panes = plain.map((g, k) => {
    const color = g.getAttribute("color"),
      gear = g.getAttribute("gear"),
      index = g.getIndex(),
      at = g.getAttribute("position");
    return {
      g: gear,
      k,
      at,
      ...glazed(at.array, (v) => Math.abs(color.getW(v) - 0.25) < 0.1 && gear.getX(v) < 0.5, index?.array ?? []),
    };
  });
  for (const { g, k, at, of, panes: own } of panes) {
    const near = panes[farOnly ? k : k - (k % 2)].panes,
      to = own.map((p) => (near.length ? nearest(near, p) + 1 : 0));
    for (let v = 0; v < at.count; v += 1)
      if (of[v]) {
        const p = own[of[v] - 1];
        g.setXYZW(v, 0, to[of[v] - 1], cracks(p) ? 1 : 0, p.low[1]);
      }
  }
  all.forEach(
    ({ id, front, rear, wide, tall }, k) =>
      panes[farOnly ? k : k * 2].panes.length &&
      models.set(id, { shell: { front, rear, wide, tall }, panes: panes[farOnly ? k : k * 2].panes }),
  );
  const table = harmUniform(),
    total = (pick: (g: THREE.BufferGeometry) => number) => plain.reduce((a, g) => a + pick(g), 0),
    cars = moves(
      new THREE.BatchedMesh(
        most,
        total((g) => g.attributes.position.count),
        total((g) => g.getIndex()?.count ?? 0),
        paintwork(lit, table, all.length === 1 && all[0].id === bendy.id),
      ),
    ),
    list = drawnTall(all, plain, farOnly ? 1 : 2),
    ids = plain.map((g) => cars.addGeometry(shortNormals(g))),
    shapeAt = farOnly ? ids.flatMap((id) => [id, id]) : ids,
    slots: number[] = [];
  cars.sortObjects = false;
  cars.frustumCulled = false;
  cars.receiveShadow = true;
  scene.add(cars);
  for (let k = 0; k < most; k += 1) {
    cars.addInstance(shapeAt[0]);
    cars.setVisibleAt(k, false);
    cars.setColorAt(k, resting() as unknown as THREE.Color);
    slots.push(k);
  }
  return { list, cars, shapeAt, slots, harm: battered(scene, cars, table, most, nearOf(shapeAt)) };
};
