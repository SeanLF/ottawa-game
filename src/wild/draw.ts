import * as THREE from "three";
import { sunWay, uni } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { free } from "../draw/onecopy";
import list from "./coats.json" with { type: "json" };
import table from "./found.json" with { type: "json" };
import { shadow } from "../people/shadow";
import { pixels } from "../draw/pixels";
import { LAMPS, lamps, LIT } from "../placed/lamps";
import { sendRows } from "../draw/rows";
import { bodies, FOUND, PELTS, peltOf } from "./found.ts";
import { FAR, type Grain, type Kind, LOFTED, loft, type Lofted, NEAR, OWN, ownOf, ROWS, shapes } from "./loft.ts";
import { type Held, poseOf } from "./pose.ts";

/** Found bodies have one coat each, by the name of their kind. */
export type Coat = keyof typeof list | keyof typeof table;
const COATS: string[] = Object.keys(list);
const STILL = [0, 0, 0] as const,
  FIRST = Object.fromEntries(
    LOFTED.map((kind) => [kind, COATS.findIndex((coat) => (list as Record<string, string>)[coat] === kind)]),
  ) as Record<Kind, number>;
const PICTURE = "/wild/coats-5.webp",
  SIZE = 512,
  ROOM = { near: 60, far: 300, shade: 120 },
  HERD = { near: 12, far: 60, shade: 24 },
  CLOSE = 20,
  SHADES = 70,
  BEHIND = 25,
  NAMES = ["at", "neck", "gait", "wing", "who"] as const;
/** What one animal does now. Everything else about it is in the net and in the shader. */
export interface Shown extends Omit<Held, "tail"> {
  kind: Kind /** Its first coat, if none is named. */;
  coat?: Coat;
  tail?: Held["tail"];
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  tint: number;
  phase: number;
  stride: number;
  flap: number;
  beat: number;
  roll: number /** Up a trunk: 1.57 with its head to the sky. */;
  lean?: number /** It throws no shadow on what is under it: it flies or swims. */;
  aloft: boolean;
}

/** Two lists of a neck of three arcs and all that hangs on a body, for a mesh whose corners only know their own number. `curl` in loft.ts is the same sum. */
const MOVES = `
attribute vec4 at; attribute vec4 neck; attribute vec4 gait; attribute vec4 wing; attribute vec4 who; uniform highp sampler2D uShapes; uniform float uCells; varying vec3 vCoat; varying float vTint; vec3 beastN;
vec4 cellAt(float k, float row) { return texelFetch(uShapes, ivec2(int(k + 0.5), int(who.x * ${ROWS}.0 + row + 0.5)), 0); }
void turnBy(inout vec2 p, float a) { float c = cos(a), s = sin(a); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
vec3 curled(vec2 from, float way, vec3 longs, vec3 turns, float s) { vec3 p = vec3(from, way); float left = s; for (int k = 0; k < 3; k++) { float l = min(left, longs[k]), t = turns[k] * l / longs[k]; p.xy += abs(t) < 0.0001 ? l * vec2(cos(p.z), sin(p.z)) : l / t * vec2(sin(p.z + t) - sin(p.z), cos(p.z) - cos(p.z + t)); p.z += t; left -= l; } return p; }
vec3 moved() {
  float id = position.x;
  vec4 a = cellAt(id, 0.0), b = cellAt(id, 1.0), c = cellAt(id, 2.0), o = cellAt(uCells, 0.0), longs = cellAt(uCells, 1.0), hip = cellAt(uCells, 2.0), joint = cellAt(uCells, 3.0);
  bool beast = hip.z > 0.5; vec3 p = a.xyz, n = b.xyz; float open = beast ? 0.0 : wing.x, sit = gait.z, tips = gait.w;
  if (b.w > 3.5) {
    vec4 from = cellAt(uCells, 4.0), far = cellAt(uCells + 1.0, 0.0); vec3 m = curled(from.xy, from.z, far.xyz, wing.xyz, a.w); turnBy(p.xy, m.z); p.xy += m.xy; turnBy(n.xy, m.z);
  } else if (b.w > 2.5) {
    vec4 d = cellAt(id, 3.0), e = cellAt(id, 4.0); p = mix(p, d.xyz, open); n = mix(n, e.xyz, open);
    float swing = c.z * open * (0.1 + wing.z * sin(wing.y - c.w * 0.9) * (0.4 + 0.6 * c.w)); vec2 q = vec2(p.z - c.z * joint.z, p.y - joint.y), m = n.zy; turnBy(q, swing); turnBy(m, swing); p.z = q.x + c.z * joint.z; p.y = q.y + joint.y; n.zy = m;
  } else if (b.w > 1.5) {
    vec4 d = cellAt(id, 3.0), e = cellAt(id, 4.0); float beat = gait.x + d.w, step = gait.y * 0.3 * max(0.0, cos(beat)), g = gait.y * 0.5 * sin(beat) - open * open * 1.45, lift = e.w > 0.5 ? sin(tips) * (e.x - hip.x) * (1.0 - sit) : 0.0, tucked = beast ? (e.w > 0.5 ? step - lift / e.y : max(sit * o.w / hip.y, step)) : max(sit, step);
    if (beast && e.w > 0.5) g += sit * 0.9;
    vec2 q = (d.xy - e.xy) * vec2(1.0, 1.0 - tucked), f = a.xy - d.xy; turnBy(q, g); turnBy(f, g * max(open, beast ? 0.4 : 0.0)); p.xy = e.xy + q + f; if (!beast) p.x = e.x + (p.x - e.x) * (1.0 - sit); turnBy(n.xy, g); p.y += lift;
    p.xy = mix(p.xy, a.xy, a.w); tips *= mix(e.w * sit, 1.0, a.w);
  } else if (b.w > 0.5) {
    vec3 m = curled(o.xy, o.z, longs.xyz, neck.xyz, a.w); turnBy(p.xy, m.z); p.xy += m.xy; turnBy(n.xy, m.z);
    float g = neck.w * min(1.0, a.w / (longs.x + longs.y)); vec2 q = vec2(p.x - o.x, p.z), k = n.xz; turnBy(q, g); turnBy(k, g); p.xz = vec2(q.x + o.x, q.y); n.xz = k;
  }
  { vec2 q = p.xy - hip.xy; turnBy(q, tips); p.xy = q + hip.xy; turnBy(n.xy, tips); }
  if (!beast && (b.w < 1.5 || b.w > 2.5)) { float g = wing.w + gait.y * sin(gait.x) * 0.07; vec2 q = vec2(p.z, p.y - hip.y); turnBy(q, g); p.zy = q + vec2(0.0, hip.y); turnBy(n.zy, g); }
  p.y -= sit * o.w; p *= who.z; if (beast && wing.w != 0.0) { turnBy(p.xy, wing.w); turnBy(n.xy, wing.w); }
  vec2 f = vec2(cos(at.w), sin(at.w)); vCoat = vec3(c.xy, who.y); vTint = who.w;
  beastN = vec3(n.x * f.x + n.z * f.y, n.y, n.z * f.x - n.x * f.y);
  return at.xyz + vec3(p.x * f.x + p.z * f.y, p.y, p.z * f.x - p.x * f.y);
}`;
const FLAT =
  "{ float up = max(0.0, transformed.y - at.y); transformed.xz -= uSun.xz / uSun.y * up; transformed.y = at.y + 0.03; }";
type Net = THREE.InstancedBufferGeometry;

export const fauna = async (scene: THREE.Scene | THREE.Group) => {
  const layers = async (file: string, size: number, many: number): Promise<THREE.DataArrayTexture> => {
    const { data } = await pixels(file, { size: 0, flip: false, red: false });
    const step = spare ? Math.max(1, Math.round(1 / tablet.wildCoatScale)) : 1,
      side = size / step;
    const raw =
      step === 1
        ? new Uint8Array(data.buffer, data.byteOffset, side * side * 4 * many)
        : (() => {
            const out = new Uint8Array(side * side * 4 * many);
            for (let z = 0; z < many; z += 1)
              for (let y = 0; y < side; y += 1)
                for (let x = 0; x < side; x += 1) {
                  const o = (z * side * side + y * side + x) * 4;
                  for (let c = 0; c < 4; c += 1) {
                    let sum = 0;
                    for (let dy = 0; dy < step; dy += 1)
                      for (let dx = 0; dx < step; dx += 1)
                        sum += data[((z * size + y * step + dy) * size + x * step + dx) * 4 + c];
                    out[o + c] = sum / (step * step);
                  }
                }
            free(data);
            return out;
          })();
    const all = new THREE.DataArrayTexture(raw, side, side, many);
    Object.assign(all, {
      colorSpace: THREE.SRGBColorSpace,
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
      anisotropy: spare ? tablet.anisotropy : 4,
      needsUpdate: true,
    });
    all.onUpdate = () => {
      (all.image as { data: unknown }).data = null;
      all.onUpdate = null;
    };
    return all;
  };
  const coats = await layers(PICTURE, SIZE, COATS.length);
  /** Draws kinds whose nets have the same corners in the same order. */
  const make = (
    kinds: readonly Kind[],
    lofts: readonly Lofted[],
    coats: THREE.Texture,
    coatOf: (o: Shown) => number,
    room: number,
    name: string,
    flat: boolean,
  ): THREE.Mesh<Net> & { shapes: THREE.Texture; put: (one: Shown) => void; done: () => void } => {
    const cells = lofts[0].count,
      wide = cells + OWN,
      data = new Float32Array(wide * ROWS * kinds.length * 4);
    lofts.forEach((l, k) => {
      for (let v = 0; v < cells; v += 1)
        for (let r = 0; r < ROWS; r += 1)
          data.set(l.cells.subarray((v * ROWS + r) * 4, (v * ROWS + r + 1) * 4), ((k * ROWS + r) * wide + v) * 4);
      const own = ownOf(kinds[k]);
      for (let r = 0; r * 4 < own.length; r += 1)
        data.set(own.slice(r * 4, r * 4 + 4), ((k * ROWS + (r % ROWS)) * wide + cells + Math.floor(r / ROWS)) * 4);
    });
    const forms = new THREE.DataTexture(data, wide, ROWS * kinds.length, THREE.RGBAFormat, THREE.FloatType),
      net = new THREE.InstancedBufferGeometry(),
      rows = NAMES.map((n) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        net.setAttribute(n, a);
        return a;
      });
    forms.needsUpdate = true;
    net.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array(cells * 3).map((_, k) => (k % 3 ? 0 : k / 3)),
        3,
      ),
    );
    net.setIndex(lofts[0].index);
    net.instanceCount = 0;
    const material = flat ? shadow() : new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
    material.customProgramCacheKey = () => `wild${flat}`;
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni, {
        uShapes: { value: forms },
        uCells: { value: cells },
        uCoats: { value: coats },
        uSun: { value: sunWay },
        uLamps: lamps,
      });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${MOVES}\nuniform vec3 uSun;`)
        .replace("#include <beginnormal_vertex>", "vec3 placed = moved(); vec3 objectNormal = beastN;")
        .replace(
          "#include <begin_vertex>",
          `${flat ? "vec3 placed1 = moved(); vec3 transformed = placed1;" : "vec3 transformed = placed;"}${flat ? FLAT : ""}`,
        );
      if (flat) {
        s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
        s.vertexShader = s.vertexShader.replace("vec3 placed = moved(); ", "");
        return;
      }
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\n${LAMPS}\nuniform highp sampler2DArray uCoats; varying vec3 vCoat; varying float vTint;`,
        )
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nploughed = 1.0; diffuseColor.rgb = texture(uCoats, vCoat).rgb * vTint;",
        )
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${LIT}`);
    };
    const mesh = new THREE.Mesh(net, material);
    mesh.name = `wild ${name}`;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.receiveShadow = true;
    if (flat) mesh.renderOrder = 1;
    scene.add(mesh);
    const [at, neck, gait, wing, who] = rows;
    let n = 0;
    return Object.assign(mesh, {
      shapes: forms,
      put: (o: Shown): void => {
        if (n >= room) return;
        at.setXYZW(n, o.x, o.z, -o.y, o.face);
        neck.setXYZW(n, o.turns[0], o.turns[1], o.turns[2], o.yaw);
        gait.setXYZW(n, o.phase, o.stride, o.sit, o.pitch);
        if (shapes[o.kind].wing) wing.setXYZW(n, o.open, o.flap, o.beat, o.roll);
        else {
          const [a, b, c] = o.tail ?? STILL;
          wing.setXYZW(n, a, b, c, o.lean ?? 0);
        }
        who.setXYZW(n, kinds.indexOf(o.kind), coatOf(o), o.size, o.tint);
        n += 1;
      },
      done: (): void => {
        net.instanceCount = n;
        mesh.visible = n > 0;
        if (n) for (const a of rows) sendRows(a, n);
        n = 0;
      },
    });
  };
  const own = (o: Shown): number => (o.coat ? COATS.indexOf(o.coat) : FIRST[o.kind]),
    nets = (g: Grain): Lofted[] =>
      LOFTED.map((kind) => {
        const { turns, tail } = poseOf(kind, "stand");
        return loft(kind, g, turns, tail);
      }),
    small = nets(FAR);
  type Set3 = Record<"near" | "far" | "shade", ReturnType<typeof make>>;
  const lofted: Set3 = {
    near: make(LOFTED, nets(NEAR), coats, own, ROOM.near, "near", false),
    far: make(LOFTED, small, coats, own, ROOM.far, "far", false),
    shade: make(LOFTED, small, coats, own, ROOM.shade, "shade", true),
  };
  /** Every found body is a mesh of its own, with the same program. */
  const herds = new Map<Kind, Set3>(),
    sets = (): Set3[] => [lofted, ...herds.values()],
    meshes = () => sets().flatMap(({ near, far, shade }) => [near, far, shade]),
    setOf = (kind: Kind): Set3 | undefined => (FOUND.includes(kind) ? herds.get(kind) : lofted);
  let pelts: THREE.Texture | null = null,
    over = false;
  void Promise.all([bodies(), layers(PELTS.file, PELTS.size, PELTS.many)])
    .then(([all, skins]) => {
      if (over) {
        skins.dispose();
        return;
      }
      pelts = skins;
      FOUND.forEach((kind, k) => {
        const [close, away] = all[k],
          pelt = (): number => peltOf(kind);
        herds.set(kind, {
          near: make([kind], [close], skins, pelt, HERD.near, `near ${kind}`, false),
          far: make([kind], [away], skins, pelt, HERD.far, `far ${kind}`, false),
          shade: make([kind], [away], skins, pelt, HERD.shade, `shade ${kind}`, true),
        });
      });
    })
    .catch((e: unknown) => {
      console.warn("the large animals did not load", String(e));
    });
  const eye = new THREE.Vector3(),
    ahead = new THREE.Vector3();
  return {
    from: (camera: THREE.Camera): void => {
      eye.copy(camera.position);
      camera.getWorldDirection(ahead);
    },
    put: (o: Shown): void => {
      const dx = o.x - eye.x,
        dy = o.z - eye.y,
        dz = -o.y - eye.z,
        off = Math.hypot(dx, dy, dz);
      if (off > BEHIND && dx * ahead.x + dy * ahead.y + dz * ahead.z < 0) return;
      const set = setOf(o.kind);
      if (!set) return;
      if (off < CLOSE) set.near.put(o);
      else set.far.put(o);
      if (!o.aloft && off < SHADES) set.shade.put(o);
    },
    /** Draws just this one, from close by. */
    one: (o: Shown): void => {
      const set = setOf(o.kind);
      if (!set) return;
      set.near.put(o);
      if (!o.aloft) set.shade.put(o);
      set.near.done();
      set.shade.done();
    },
    end: (): void => {
      over = true;
      for (const m of meshes()) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        m.shapes.dispose();
      }
      coats.dispose();
      pelts?.dispose();
    },
    show: (): void => {
      for (const m of meshes()) m.done();
    },
    /** Triangles and draw calls of the last picture, for the numbers panel and the checks. */
    costs: () =>
      meshes().map((m) => ({
        name: m.name,
        many: m.visible ? m.geometry.instanceCount : 0,
        each: (m.geometry.index?.count ?? 0) / 3,
      })),
  };
};
