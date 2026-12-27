import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { taken } from "../player/taken";
import { bendy, frontShift, hinge } from "../transit/joint";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TURN } from "../sky/beacons";
import { sunWay, uni } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { battered, HARMED, harmUniform } from "../harm/battered";
import { cracks, glazed, models, nearest } from "../harm/harm.ts";
import type { Drawn } from "../old/drawn.ts";
import { oneCopy } from "../draw/onecopy";
import type { Machine } from "./plough";
import frame from "../people/bikes.json";
import cityKinds from "../transit/kinds.json" with { type: "json" };
import { livery } from "../transit/coach.glsl";
import { busTake } from "../transit/take";
import { coated } from "../taking/livery.ts";
import { climate } from "../core/calendar";
import { world } from "../core/world";
import { works } from "../street/works";

export type Part = [code: number, x: number, y: number, z: number];
export interface Vehicle extends Machine {
  file?: string;
  parts?: (Part | null)[];
  farParts?: (Part | null)[];
  wheels?: [x: number, y: number, z: number, r: number][];
  fit?: string;
  gear?: number;
  base?: number /** A horse pulls it. */;
  drawn?: Drawn;
}
export interface Yard {
  list: Vehicle[];
  cars: THREE.BatchedMesh;
  shade: THREE.BatchedMesh;
  shapeAt: number[];
  shadeAt: number[];
  slots: number[];
  harm: ReturnType<typeof battered>;
}
const files = new Map<string, string>(
  Object.entries(frame.bikes).flatMap(([id, spec]) => ("file" in spec ? [[`bike-${id}`, spec.file] as const] : [])),
);
const axis = (frame.headAngle * Math.PI) / 180,
  seat = (frame.seatAngle * Math.PI) / 180,
  f = (n: number) => n.toFixed(5);
const GEAR = `
attribute vec4 gear;
attribute float joint; uniform float uOnJoint;
vec3 jointed(vec3 p, float bend) { float a = joint * bend, c = cos(a), s = sin(a), z = p.z - ${f(hinge)}; return vec3(p.x * c + z * s, p.y, z * c - p.x * s + ${f(hinge)}); }
float hingeOf(float stamp) { return mod(stamp, 3.0) - 1.2; }
vec3 aboutX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 aboutY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
vec3 aboutHead(vec3 p, float a) { vec3 d = vec3(0.0, ${f(Math.sin(axis))}, ${f(-Math.cos(axis))}); float c = cos(a); return p * c + cross(d, p) * sin(a) + d * dot(d, p) * (1.0 - c); }
vec3 beltAt(float d, float reach, float r) {
  float run = 2.0 * reach, arc = 3.14159265 * r; d = mod(d, 2.0 * (run + arc)); if (d < run) return vec3(0.0, d - reach, 0.0);
  d -= run; if (d < arc) return vec3(r - cos(d / r) * r, reach + sin(d / r) * r, -d / r);
  d -= arc; if (d < run) return vec3(2.0 * r, reach - d, 3.14159265);
  d -= run; return vec3(r + cos(d / r) * r, -reach - sin(d / r) * r, 3.14159265 - d / r);
}
void snowGear(float code, inout vec3 p, inout vec3 n, vec4 own) {
  float belt = mod(code, 2.0) > 0.5 ? own.y : own.z, lift = floor(mod(own.w, 2000.0) / 10.0) * 0.01;
  if (code < 10.5) { vec3 was = beltAt(gear.y, gear.z, gear.w), now = beltAt(gear.y - belt, gear.z, gear.w), pin = vec3(0.0, was.x + 0.01, was.y + gear.x - code); float by = now.z - was.z; p = aboutX(p - pin, by) + vec3(0.0, now.x + 0.01, now.y + gear.x - code); n = aboutX(n, by); }
  else if (code < 12.5) { vec3 pin = vec3(0.0, gear.yz); p = aboutX(p - pin, belt / gear.w) + pin; n = aboutX(n, belt / gear.w); }
  else if (code < 13.5) { vec3 pin = vec3(0.0, gear.zw); p = aboutY(aboutX(aboutY(p - pin, -gear.y), own.z), gear.y) + pin; n = aboutY(aboutX(aboutY(n, -gear.y), own.z), gear.y); }
  else if (code > 17.5) { vec3 pin = vec3(0.0, 0.0, gear.w); p = own.w > 0.02 ? vec3(0.0, 1.0, gear.y) : mix(p, aboutY(p - pin, own.z) + pin, clamp((p.z - gear.y) / (gear.z - gear.y), 0.0, 1.0)); }
  else if (code > 16.5) { vec3 pin = vec3(0.0, gear.y, gear.w); float fall = gear.z * own.w; p = aboutY(aboutX(p - pin, fall), own.z) + pin; n = aboutY(aboutX(n, fall), own.z); }
  else if (code > 15.5) { float churn = own.y * 2.4; vec3 pin = vec3(0.0, gear.zw); p = aboutY(aboutX(aboutY(p - pin, -gear.y), churn), gear.y) + pin; n = aboutY(aboutX(aboutY(n, -gear.y), churn), gear.y); }
  else if (code > 14.5) { float side = floor(own.w / 2000.0) * 0.0314159265; vec3 pin = vec3(0.0, 0.0, gear.w); p = aboutY(p - pin, side) + pin; n = aboutY(n, side); }
  else { vec3 pin = vec3(0.0, gear.zw); p = aboutX(p - pin, -gear.y * lift) + pin; n = aboutX(n, -gear.y * lift); }
}
void loadGear(float code, inout vec3 p, inout vec3 n, float turn) {
  float all = floor((turn + 2.0) / 4.0), gone = floor(all / 128.0) / 127.0, open = mod(all, 128.0) / 127.0; vec3 pin = vec3(0.0, gear.yz);
  if (code < 40.5) { if (gone > 0.99) { p = pin; return; } p = mix(p, vec3(p.x, pin.yz + (p.yz - pin.yz) * 0.3), gone); }
  p = aboutX(p - pin, gear.w * open) + pin; n = aboutX(n, gear.w * open);
}
void geared(inout vec3 p, inout vec3 n, vec4 own) {
  float code = floor(gear.x + 0.5); if (code < 0.5) return; if (code > 39.5) { loadGear(code, p, n, own.z); return; } if (code > 8.5) { snowGear(code, p, n, own); return; }
  float crank = mod(own.w, 10.0), raise = floor(own.w / 10.0) * 0.01, roll = own.y / max(gear.z, 0.1); vec3 at = gear.yzw;
  if (code < 2.5) { p = aboutX(p - at, roll); n = aboutX(n, roll); if (code > 1.5) { float turn = own.z - floor((own.z + 2.0) / 4.0) * 4.0; p = aboutY(p, turn); n = aboutY(n, turn); } p += at; }
  else if (code < 3.5) { p = aboutX(p - at, crank) + at; n = aboutX(n, crank); }
  else if (code < 5.5) { float s = code < 4.5 ? 1.0 : -1.0; vec3 arm = vec3(0.0, s * ${f(frame.crank)}, 0.0); p += aboutX(arm, crank) - arm; }
  else if (code < 7.5) { if (code > 6.5) { p = aboutX(p - at, roll) + at; n = aboutX(n, roll); } vec3 pin = at - vec3(0.0, ${f(Math.cos(axis) * frame.rake)}, ${f(Math.sin(axis) * frame.rake)}); p = aboutHead(p - pin, own.z) + pin; n = aboutHead(n, own.z); }
  else p += vec3(0.0, ${f(Math.sin(seat))}, ${f(-Math.cos(seat))}) * raise;
}
vec3 paintOf(float packed) { vec3 c = vec3(floor(packed / 65536.0), floor(mod(packed, 65536.0) / 256.0), mod(packed, 256.0)) / 255.0; return c * c; }`;
export const packed = (c: THREE.Color): number =>
  [c.r, c.g, c.b].reduce((all, v) => all * 256 + Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255), 0);
export const drive = (crank: number, raise: number): number =>
  (((crank % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) + Math.max(0, Math.round(raise * 100)) * 10;
/** The turn of the front wheels, and with it how far the stakes, the box or the hatch of a truck are open and how much of its load is gone, both from 0 to 1. */
export const laden = (turn: number, open: number, gone: number): number =>
  turn + 4 * (Math.round(open * 127) + 128 * Math.round(gone * 127));
const busInk = 160 / 255;
const coats = coated(packed),
  winterLoad = { value: 0 },
  snowLoad = { value: new THREE.Color(works.stock.snow) };
const paintwork = (own: boolean, lit: boolean, table: ReturnType<typeof harmUniform>, steerJoint: boolean) => {
  const m = own
    ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 })
    : new THREE.ShadowMaterial({
        color: 0x0b1420,
        opacity: 0.5,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        stencilWrite: true,
        stencilRef: 1,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp,
      });
  const onJoint = { value: 0 };
  m.onBeforeRender = () => {
    if (own) winterLoad.value = Number(climate(world.get().month).season === "winter");
    if (steerJoint) onJoint.value = taken.now?.joint ?? 0;
  };
  m.customProgramCacheKey = () => `ride${own}${lit}${steerJoint}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSeason: uni.uSeason,
      uNight: uni.uNight,
      uT: uni.uT,
      uSun: { value: sunWay },
      uHarm: table,
      uWinterLoad: winterLoad,
      uSnowLoad: snowLoad,
      uOnJoint: onJoint,
      ...coats.uniforms,
    });
    if (own) {
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying float vBrake; varying vec3 vRideAt; varying float vBendy; ${coats.vertexHead}`,
        )
        .replace("void main() {", `${GEAR}${HARMED.vertex}\nvoid main() {`)
        .replace(
          "#include <color_vertex>",
          `vColor = color; vRideAt = position; vec4 mine = getBatchingColor(getIndirectIndex(gl_DrawID)); bool worn = mine.x < 0.0; if (worn) mine.x = -1.0 - mine.x; vBendy = step(0.001, abs(joint)); if (abs(color.a - 0.5) < 0.1) vColor.rgb *= paintOf(mine.x); vBrake = ${lit ? "mod(mine.w, 10.0) > 1.5 ? -1.0 : min(mod(mine.w, 10.0), 1.0)" : "min(mine.w, 1.0)"}; vec3 placed = position, upward = normal; geared(placed, upward, mine); if (vBendy > 0.5 && joint > 0.0) { float bend = ${steerJoint ? "uOnJoint" : "hingeOf(mine.w)"}; placed = jointed(placed, bend); upward = aboutY(upward, joint * bend); } ${steerJoint ? "" : "if (vBendy > 0.5) vBrake = -1.0;"} ${coats.vertex} vHarm = vec4(0.0); vBody = vec3(0.0); if (worn) harmed(int(getIndirectIndex(gl_DrawID)), placed);`,
        )
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = upward;")
        .replace("#include <begin_vertex>", "vec3 transformed = placed;");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying float vBrake; varying vec3 vRideAt; varying float vBendy; ${livery} uniform float uWinterLoad; uniform vec3 uSnowLoad; ${coats.fragmentHead}${HARMED.fragment}`,
        )
        .replace(
          "#include <color_fragment>",
          `diffuseColor.rgb *= vColor.rgb; float kind = vColor.a, hurt = 0.0; if (abs(kind - ${f(busInk)}) < 0.001) diffuseColor.rgb = livery(vRideAt, mix(vec2(${f(busTake.coach.front)}, ${f(busTake.coach.long)}), vec2(${f(bendy.front)}, ${f(bendy.long)}), vBendy)); if (abs(kind - ${f(works.stock.tag / 255)}) < 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, uSnowLoad * (0.92 + 0.2 * vColor.r), uWinterLoad); ploughed = 0.72; ${coats.fragment} if (vHarm.w > 0.5) hurt = harmed(kind, diffuseColor.rgb);`,
        )
        .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\n${HARMED.normal}`)
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = abs(kind - 0.25) < 0.1 ? 0.06 : abs(kind - 0.5) < 0.1 ? 0.3 : 0.7; roughnessFactor = mix(roughnessFactor, 0.85, hurt);",
        )
        .replace(
          "#include <emissivemap_fragment>",
          "if (vHarm.x > 0.4 || vBrake < -0.5) {} else if (kind > 0.95) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * (0.25 * uNight + 1.3 * vBrake); else if (kind > 0.68) totalEmissiveRadiance += vec3(1.0, 0.92, 0.78) * (0.15 + 2.6 * uNight);",
        );
      if (lit)
        s.fragmentShader = s.fragmentShader
          .replace("varying float vBrake;", `varying float vBrake; uniform float uT; ${TURN}`)
          .replace(
            "else if (kind > 0.95)",
            "else if (abs(kind - 0.376) < 0.02) totalEmissiveRadiance += vec3(1.0, 0.36, 0.01) * (0.5 + 1.6 * pow(0.5 + 0.5 * sin(turnAt(1.0)), 4.0)); else if (kind > 0.95)",
          );
    } else {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\nuniform vec3 uSun; ${GEAR}`)
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = vec3(position);
${steerJoint ? "if (joint > 0.0) transformed = jointed(transformed, uOnJoint);" : ""}
#ifdef USE_BATCHING_COLOR
float stamp = getBatchingColor(getIndirectIndex(gl_DrawID)).x;
if (joint > 0.0 && stamp >= 12.0 && stamp < 21.0) transformed = jointed(transformed, hingeOf(stamp));
#endif
 { mat3 own = mat3(getBatchingMatrix(getIndirectIndex(gl_DrawID))); vec3 low = transpose(own) * uSun; float up = max(0.0, transformed.y); transformed.xz -= low.xz / max(low.y, 0.08) * up; transformed.y = 0.03; }`,
        );
      s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    }
  };
  return m;
};
const partsOf = (v: Vehicle): (Part | null)[] =>
  v.parts ?? (v.wheels ?? []).map(([x, y, z]) => [z > 0 ? 2 : 1, x, y, z]);
/** The one mesh of a vehicle or helmet file as plain numbers. */
export const flat = (
  scene: THREE.Group,
  parts: (Part | null)[],
  busShift?: number,
  section?: "front" | "rear",
): THREE.BufferGeometry => {
  let g = new THREE.BufferGeometry(),
    at = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      g = o.geometry;
      at = o.matrixWorld;
    }
  });
  const out = new THREE.BufferGeometry(),
    count = g.getAttribute("position").count,
    own = g.getAttribute("_part"),
    gear = new Float32Array(count * 4);
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["color", 4],
  ] as const) {
    const a = g.getAttribute(name),
      data = new Float32Array(count * size);
    for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  if (own)
    for (let k = 0; k < count; k += 1) {
      const part = parts[own.getX(k) - 1];
      if (part) gear.set(part, k * 4);
    }
  out.setIndex(g.getIndex()).applyMatrix4(at);
  const joint = new Float32Array(count);
  if (busShift !== undefined) {
    const shift = busShift,
      color = out.getAttribute("color");
    out.translate(0, 0, shift);
    for (let k = 0; k < count; k += 1) {
      const code = Math.round(own.getX(k)),
        mark = Math.round(color.getW(k) * 255);
      if (section) joint[k] = section === "front" ? -1 : code === 5 ? own.getY(k) || -1 : 1;
      if (code === 1 || code === 2) gear.set([code, own.getW(k), own.getY(k), own.getZ(k) + shift], k * 4);
      if (mark === 128) color.setW(k, busInk);
      if (mark === 32 || mark === 80 || mark === 64) {
        const dark = mark === 64 ? 0.06 : 0.015;
        color.setXYZW(k, dark, dark * 1.1, dark * 1.2, mark === 64 ? 64 / 255 : 0);
      }
    }
  }
  return out
    .setAttribute("gear", new THREE.BufferAttribute(gear, 4))
    .setAttribute("joint", new THREE.BufferAttribute(joint, 1));
};
/** The paint as the bytes that stand in the file. */
const inked = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(
      Uint8Array.from(g.getAttribute("color").array, (v) => Math.round(v * 255)),
      4,
      true,
    ),
  );
/** What lies on the street under a car is always its far shape, and needs no paint. */
const shadeOf = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
  new THREE.BufferGeometry()
    .setAttribute("position", g.getAttribute("position"))
    .setAttribute("normal", g.getAttribute("normal"))
    .setAttribute("joint", g.getAttribute("joint"))
    .setIndex(g.getIndex());
/** Stands outside the garage, or it would keep every shape of it a second time. */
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
          const [front, rear] = await Promise.all(cityKinds.bendy.sections.map((id) => load(id, level)));
          return inked(mergeGeometries([flat(front, [], frontShift, "front"), flat(rear, [], hinge, "rear")]));
        }
        const shift = c.id === busTake.coach.id ? busTake.coach.front - cityKinds.bus.front : undefined;
        return inked(
          flat(
            await load(c.file ?? files.get(c.id) ?? c.id, level),
            (level === "far" && c.farParts) || partsOf(c),
            shift,
          ),
        );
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
  /** Glass has no place among the moving parts, so there its number, its kind and its sill are kept. */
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
    bed = (own: boolean, shapes: THREE.BufferGeometry[]) => {
      const total = (pick: (g: THREE.BufferGeometry) => number) => shapes.reduce((a, g) => a + pick(g), 0),
        m = new THREE.BatchedMesh(
          most,
          total((g) => g.attributes.position.count),
          total((g) => g.getIndex()?.count ?? 0),
          paintwork(own, lit, table, all.length === 1 && all[0].id === bendy.id),
        );
      m.sortObjects = false;
      m.frustumCulled = false;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
  const low = (farOnly ? plain : plain.filter((_, k) => k % 2)).map(shadeOf),
    cars = bed(true, plain),
    shade = bed(false, low),
    ids = plain.map((g) => cars.addGeometry(g)),
    shapeAt = farOnly ? ids.flatMap((id) => [id, id]) : ids,
    under = low.map((g) => shade.addGeometry(g)),
    shadeAt = under.flatMap((id) => [id, id]),
    slots: number[] = [],
    ball = new THREE.Sphere();
  for (const id of under) shade.getBoundingSphereAt(id, ball);
  oneCopy(shade.geometry);
  shade.renderOrder = 3;
  for (let k = 0; k < most; k += 1) {
    cars.addInstance(shapeAt[0]);
    shade.addInstance(shadeAt[1]);
    cars.setVisibleAt(k, false);
    shade.setVisibleAt(k, false);
    cars.setColorAt(k, new THREE.Vector4(1, 1, 1, 0) as unknown as THREE.Color);
    slots.push(k);
  }
  return { list: all, cars, shade, shapeAt, shadeAt, slots, harm: battered(scene, cars, table, most, nearOf(shapeAt)) };
};
