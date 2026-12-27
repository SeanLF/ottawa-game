import { bytesOf, modelOf } from "./packed/binary";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, onChip, sunWay, uni } from "./core";
import { sheet } from "./people/closet";
import { once } from "./people/once";
import { BONE, LAID } from "./people/bones.glsl";
import { DULL } from "./people/cabin.glsl";
import {
  ABOARD,
  BARE,
  chillOf,
  clad,
  coated,
  CUTS,
  FITTED,
  GREY,
  ILL,
  indoors,
  olden,
  oldWear,
  plagued,
  received,
  rimOf,
  rowOf,
  SERGE,
  sewn,
  swimsuit,
  tailored,
  type Wear,
  wearOf,
  WORN,
} from "./people/clothes";
import { MOST, packedLook, wrap } from "./people/gaze";
import { talking, uttered } from "./people/tongue.ts";
import type { Rows } from "./people/motion";
import { shadow } from "./people/shadow";
import { LAMPS, lamps, LIT } from "./placed/lamps";
import { past } from "./past";
import { sendRows } from "./rows";
import { fineOf, puts } from "./people/fine";
import { moved } from "./people/fine.glsl";
import heads from "./people/heads.json";
import { faced, type Head, headOf, lends, REACH } from "./people/heads";
import { type Met, type Mood, moodOf } from "./people/mood";
import { skies } from "./skies";
import { world } from "./world";
import limits from "./visit/limits.json";

export interface Seat {
  table: number;
  raise: Record<string, number>;
  heads: Record<string, [x: number, y: number, z: number, tilt: number][]>;
  skull: { at: [number, number, number]; size: [number, number, number] };
}
export interface Seats {
  rows: Record<string, Rows>;
  stop: number;
  people: Record<string, Seat>;
}
interface Perched {
  head: [x: number, y: number, z: number, tilt: number];
  skull: Seat["skull"];
}
interface Moves {
  tables: Kind["acts"][];
  people: Record<string, number>;
  palms: Record<string, [left: Palm, right: Palm]>;
  necks: Record<string, [number, number, number]>;
  perched: Record<string, Perched>;
}
type Palm = [bone: number, x: number, y: number, z: number];
type Coats = Record<string, { skull: [number, number, number] }>;
interface Look {
  shines: () => THREE.InstancedMesh;
  glow: THREE.InstancedMesh | null;
  near: THREE.InstancedMesh /** The fine face, for whoever stands close. */;
  fine: THREE.InstancedMesh | null;
  far: THREE.InstancedMesh;
  shade: THREE.InstancedMesh /** Which clothes it has on. */;
  worn: string | null;
  cut: { value: number } /** What its face shows from close by. */;
  head: Head | null;
  skull: THREE.Vector3;
  neck: THREE.Vector3;
}
export interface Kind {
  id: string;
  bones: number;
  frames: number;
  acts: Record<string, [first: number, count: number, fps: number, speed: number]>;
  tall: number;
  body?: string;
  suit?: string /** His own sheet, when it is not that of the body. */;
  sheet?: string;
  beast?: true /** It has a plainer shape for far away. */;
  far?: boolean;
}
/** Empty pose rows on loan, for bodies that no recording moves. `now` gives the bones of an act at a time, twelve numbers for each bone. */
interface Loan {
  sort: (kind: number) => string | null;
  take: (kind: number) => number | null;
  give: (kind: number, row: number) => void;
  now: (kind: number, act: ArrayLike<number>, t: number) => Float32Array | null;
  write: (kind: number, row: number, cells: Float32Array) => void;
}
const { crowd: rows1 } = heads;
const mayFace = (): boolean => !document.getElementById("cover") || document.documentElement.dataset.open !== undefined;
const own = (kind: Kind): string => kind.body ?? kind.id;
const ADULT = /_Adult_/,
  EYES = 1.66,
  NEAR = 26,
  ROOM = 40,
  MOVES = "strides-4";
const skin = `
attribute vec4 act; attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform float uT; uniform vec3 uNeck; uniform float uCut; attribute vec4 wear; float look;
${BONE}
float twist(float b) { return b < 5.5 ? 0.0 : b < 6.5 ? 0.3 : b < 7.5 ? 0.6 : b < 8.5 || b > 22.5 ? 1.0 : 0.0; }
mat4 turned(float b, float row, vec3 at) { mat4 m = boneAt(b, row); float a = look * twist(b); if (a == 0.0) return m; float c = cos(a), s = sin(a); return mat4(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, at.x - c * at.x - s * at.z, 0.0, at.z + s * at.x - c * at.z, 1.0) * m; }
mat4 poseAt(float row) { vec3 at = look == 0.0 ? vec3(0.0) : (boneAt(8.0, row) * vec4(uNeck, 1.0)).xyz; return turned(joints.x, row, at) * shares.x + turned(joints.y, row, at) * shares.y + turned(joints.z, row, at) * shares.z; }
mat4 posed() { look = (fract(wear.w) - 0.5) * ${(MOST / 0.45).toFixed(4)}; if (abs(look) < 0.01) look = 0.0; float f = uT * act.z + act.w, i = floor(f); return poseAt(act.x + mod(i, act.y)) * (1.0 - f + i) + poseAt(act.x + mod(i + 1.0, act.y)) * (f - i); }`;
/** Animals and people go over from one gait to the next: `prior` is the act it comes from, the frame it is at, and how much of it is left. */
const GAITED = `attribute vec4 prior;
mat4 gaited(mat4 now) { if (prior.w < 0.004) return now; float i = floor(prior.z), t = prior.z - i; return now * (1.0 - prior.w) + (poseAt(prior.x + mod(i, prior.y)) * (1.0 - t) + poseAt(prior.x + mod(i + 1.0, prior.y)) * t) * prior.w; }`;
/** A long skirt: its back follows the shins, and when somebody sits it lies over the knees and falls before the shins. */
const SKIRT = `float laps = 0.0;
mat4 limb(float b, float a, float c, float t) { mat4 now = boneAt(b, a) * (1.0 - t) + boneAt(b, c) * t; return prior.w < 0.004 ? now : now * (1.0 - prior.w) + boneAt(b, prior.x + mod(floor(prior.z), prior.y)) * prior.w; }
mat4 draped(mat4 had) {
  if (puff < 0.004 || garb < 3.5 || garb > 4.5) return had;
  float f = uT * act.z + act.w, i = floor(f), a = act.x + mod(i, act.y), c = act.x + mod(i + 1.0, act.y), t = f - i, side = smoothstep(-0.1, 0.1, position.x);
  mat4 left = limb(20.0, a, c, t), right = limb(17.0, a, c, t), low = limb(21.0, a, c, t) * side + limb(18.0, a, c, t) * (1.0 - side);
  laps = smoothstep(0.3, 0.7, min(1.0 - left[1].y, 1.0 - right[1].y)) * min(1.0, puff * 2.2);
  float back = 0.6 * smoothstep(0.2, 0.75, puff) * smoothstep(-0.02, 0.2, -position.z) * (1.0 - laps);
  return had * (1.0 - laps - back) + (puff > 0.5 ? low : left * side + right * (1.0 - side)) * laps + low * back;
}`;
/** Under the roof of a bus neither the sun nor the lamps of the street reach him. Eyes keep a glint of the windows. */
const ROOFED = `if (dot(vAboard, vAboard) > 0.5) {
  vec3 out1 = inverseTransformDirection(normal, viewMatrix), side1 = cross(vec3(0.0, 1.0, 0.0), vAboard); float open1 = 1.0, glint1 = 0.0;
  #ifdef FINE
    open1 = vKind > 1.5 ? mix(0.7, 1.0, smoothstep(0.15, 0.85, vShade)) : mix(1.0, vShade, ${heads.hollows.toFixed(2)});
    if (vKind > 1.5) { vec3 sky1 = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); glint1 = 0.25 * smoothstep(0.25, 0.62, sky1.y); }
  #endif
  outgoingLight = (diffuseColor.rgb + glint1) * dullAt(vec3(dot(out1, side1), out1.y, dot(out1, vAboard))) * open1;
}`;
const dress = <M extends THREE.Material>(
  material: M,
  bones: { value: THREE.DataTexture },
  flat: boolean,
  skull: THREE.Vector3,
  neck: THREE.Vector3,
  cut: { value: number },
  beast = false,
  head: Head | null = null,
  fine = false,
): M => {
  if (fine) material.defines = { ...material.defines, FINE: "" };
  material.customProgramCacheKey = () => `folk${flat}${beast}${head !== null}${fine}${flat ? "" : sewn(cut.value)}`;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nploughed = 1.0;",
    );
    Object.assign(s.uniforms, {
      uSeason: uni.uSeason,
      uNight: uni.uNight,
      uT: uni.uT,
      uBones: bones,
      uSun: { value: sunWay },
      uSkull: { value: skull },
      uNeck: { value: neck },
      uCut: cut,
      uLamps: lamps,
    });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${skin}\n${GAITED}\n${moved("attribute")}\n${FITTED.replace("attribute vec4 wear; ", "")}\n${SKIRT}\nuniform vec3 uSun; flat varying vec3 vAboard;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `mat4 pose = ${beast ? "gaited(posed())" : "draped(gaited(posed()))"}; vec3 atRest = position, lies = normal; goes(atRest, lies); vec3 objectNormal = mat3(pose) * lies;`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = (pose * vec4(fitted(atRest) * vec3(1.0, 1.0, 1.0 - 0.5 * laps), 1.0)).xyz; if (uCut > 7.5 && uCut < 8.5) vRest = vec2(position.x, puff); vAboard = wears(${ABOARD}.0) ? normalize(instanceMatrix[2].xyz) : vec3(0.0);${flat ? `float floorAt = instanceMatrix[3].y; ${LAID}` : ""}`,
      );
    clad(s, flat);
    if (head) faced(s, head);
    if (!flat)
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\n${LAMPS}\n${DULL}\nflat varying vec3 vAboard;`)
        .replace("#include <opaque_fragment>", `${ROOFED}\n#include <opaque_fragment>`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${LIT}`);
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    else tailored(s, cut.value, material);
  };
  return material;
};
export const plain = ({ scene: root }: { scene: THREE.Group }): THREE.BufferGeometry => {
  const out = new THREE.BufferGeometry();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = o.geometry,
      count = g.getAttribute("position").count;
    for (const [name, from, size] of [
      ["position", "position", 3],
      ["normal", "normal", 3],
      ["uv", "uv", 2],
      ["joints", "skinIndex", 4],
      ["shares", "skinWeight", 4],
      ["garb", "_garb", 1],
      ["puff", "_puff", 1],
    ] as const) {
      const a = g.getAttribute(from),
        data = new Float32Array(count * size);
      if (a)
        for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
      out.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
  });
  return out;
};
const still = new Map<string, Uint16Array>();
const share = (to: THREE.BufferGeometry, from: THREE.BufferGeometry): THREE.BufferGeometry => {
  for (const [name, a] of Object.entries(from.attributes)) to.setAttribute(name, a);
  return to.setIndex(from.getIndex());
};
const bodies = (
  scene: THREE.Scene,
  grown: Kind[],
  young: Kind[],
  seats: Seats,
  coats: Coats,
  moves: Moves,
  roofed: boolean,
) => {
  const born = grown.length + young.length,
    riding = Math.max(
      ...Object.values(seats.rows).flatMap((r) => Object.values(r).map(([first, count]) => first + count)),
    ),
    all: Kind[] = [...grown, ...young].map((k) => ({
      ...k,
      acts: {
        ...k.acts,
        ...Object.fromEntries(
          Object.entries(moves.tables[moves.people[k.id]]).map(([name, [first, ...rest]]) => [
            name,
            [k.frames + riding + first, ...rest] as Kind["acts"][string],
          ]),
        ),
      },
    }));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    looks = all.map(() => null as Look | null),
    rows = all.map((k) => rowOf(k.id)),
    worn = new Map<number, Wear>();
  const shape = (kind: Kind, worn: string, level: string) => {
    const file = kind.beast
      ? `/models/folk/${kind.id}-${kind.far ? level : "near"}.glb`
      : `/models/folk/${own(kind)}${kind.suit ? `-${kind.suit}` : worn}-${level}.glb`;
    return once(file, () => modelOf(loader, file).then(plain));
  };
  const raw = bytesOf,
    sort = (id: string) => id.replace(/_\d+$/, "");
  const tableOf = (kind: Kind, poses: Uint16Array): THREE.DataTexture => {
    const table = new THREE.DataTexture(
      poses,
      kind.bones * 3,
      poses.length / (kind.bones * 12),
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    table.needsUpdate = true;
    table.onUpdate = () => {
      table.userData.sent = true;
    };
    still.set(sort(own(kind)), poses);
    return table;
  };
  const motions = (kind: Kind): Promise<{ value: THREE.DataTexture }> =>
    kind.beast
      ? once(`motions ${kind.id}`, async () => ({
          value: tableOf(kind, new Uint16Array(await raw(`/models/folk/${kind.id}.bones`))),
        }))
      : once(`motions ${sort(own(kind))}`, () =>
          Promise.all([
            raw(`/models/folk/${all.find((k) => sort(k.id) === sort(own(kind)))?.id}.bones`),
            seats.people[own(kind)]
              ? raw(`/models/folk/seat-${seats.people[own(kind)].table}.pose`)
              : new ArrayBuffer(riding * kind.bones * 24),
            raw(`/models/folk/${MOVES}-${moves.people[own(kind)]}.pose`),
          ]).then((parts) => {
            const wide = kind.bones * 12,
              poses = new Uint16Array(parts.reduce((a, p) => a + p.byteLength, 0) / 2);
            parts.forEach((p, q) => {
              poses.set(new Uint16Array(p), [0, kind.frames, kind.frames + riding][q] * wide);
            });
            return { value: tableOf(kind, poses) };
          }),
        );
  const longer = (
    name: string,
    pupil: Kind,
    rows = (): Promise<ArrayBuffer> => raw(`/models/folk/${name}-${sort(own(pupil))}.pose`),
  ): Promise<number> =>
    once(`lesson ${name} ${sort(own(pupil))}`, async () => {
      const [uniform, more] = await Promise.all([motions(pupil), rows()]),
        old = uniform.value,
        was = still.get(sort(own(pupil))) as Uint16Array,
        poses = new Uint16Array(was.length + more.byteLength / 2);
      poses.set(was);
      poses.set(new Uint16Array(more), was.length);
      uniform.value = tableOf(pupil, poses);
      old.dispose();
      return was.length / (pupil.bones * 12);
    });
  const learn = async (name: string): Promise<void> => {
    const sorts = await json<Record<string, Kind["acts"]>>(`/models/folk/${name}.json`);
    await Promise.all(
      all.map(async (kind) => {
        const acts = sorts[sort(own(kind))];
        if (!acts) return;
        const from = await longer(name, kind);
        for (const [act, [first, ...rest]] of Object.entries(acts)) kind.acts[act] = [from + first, ...rest];
      }),
    );
  };
  /** So many rows for each grown skeleton. One that nobody writes any more stays as it is and costs nothing. */
  const lend = async (count: number): Promise<Loan> => {
    const lots = new Map<string, { table: { value: THREE.DataTexture }; free: number[]; wide: number }>();
    for (const k of all) {
      const name = sort(own(k));
      if (k.beast || !name.endsWith("_Adult") || lots.has(name)) continue;
      const wide = k.bones * 12,
        first = await longer("lent", k, () => Promise.resolve(new ArrayBuffer(count * wide * 2)));
      lots.set(name, { table: await motions(k), free: Array.from({ length: count }, (_, n) => first + n), wide });
    }
    const name = (kind: number): string => sort(own(all[kind])),
      cells = (kind: number, row: number): Float32Array | null => {
        const lot = lots.get(name(kind)),
          poses = still.get(name(kind));
        return lot && poses
          ? Float32Array.from(poses.subarray(row * lot.wide, (row + 1) * lot.wide), THREE.DataUtils.fromHalfFloat)
          : null;
      },
      frame = (first: number, count: number, f: number): number => first + (((Math.floor(f) % count) + count) % count);
    return {
      sort: (kind) => (lots.has(name(kind)) ? name(kind) : null),
      take: (kind) => lots.get(name(kind))?.free.shift() ?? null,
      give: (kind, row) => {
        lots.get(name(kind))?.free.push(row);
      },
      now: (kind, act, t) =>
        cells(kind, (act[7] ?? 0) > 0.5 ? frame(act[4], act[5], act[6]) : frame(act[0], act[1], t * act[2] + act[3])),
      write: (kind, row, from) => {
        const lot = lots.get(name(kind)),
          poses = still.get(name(kind));
        if (!lot || !poses) return;
        for (let k = 0; k < lot.wide; k += 1) poses[row * lot.wide + k] = THREE.DataUtils.toHalfFloat(from[k]);
        const { value } = lot.table;
        if (value.userData.sent) value.addUpdateRange(row * lot.wide, lot.wide);
        value.needsUpdate = true;
      },
    };
  };
  let cold = 0,
    asked = "",
    then = past();
  const lives = (k: number): boolean => then && !all[k].suit && !all[k].beast;
  const clothes = (k: number): string =>
    all[k].suit || all[k].beast
      ? ""
      : then
        ? `-${olden(all[k].id, rows[k], cold).model}`
        : coated(rows[k], cold) && !(roofed && k % 2)
          ? "-coat-3"
          : "";
  const cutOf = (k: number): number =>
    CUTS.indexOf((lives(k) ? olden(all[k].id, rows[k], cold).cut : rows[k].cut) as (typeof CUTS)[number]);
  const change = async (k: number): Promise<void> => {
    const look = looks[k],
      worn = clothes(k);
    if (!look || look.worn === worn) return;
    const [close, away] = await Promise.all(["near", "far"].map((level) => shape(all[k], worn, level)));
    if (worn !== clothes(k)) return;
    look.worn = worn;
    if (look.cut.value !== cutOf(k))
      for (const m of [look.near, look.glow, look.fine]) if (m) (m.material as THREE.Material).needsUpdate = true;
    look.cut.value = cutOf(k);
    look.head?.fine.uBrow.value.setW(rimOf(own(all[k]), all[k].suit ?? worn));
    for (const [m, g] of [
      [look.near, close],
      [look.far, away],
      [look.shade, away],
    ] as const)
      share(m.geometry, g);
  };
  const weather = () => {
    const { month } = world.get(),
      { snow } = skies(),
      now = `${month},${snow > 0.3},${past()}`;
    if (now === asked) return;
    asked = now;
    then = past();
    cold = then && roofed ? 0 : chillOf(month, snow);
    worn.clear();
    all.forEach((kind, k) => {
      change(k).catch((e) => {
        console.warn("no clothes", kind.id, String(e));
      });
    });
  };
  const ahead = new THREE.PerspectiveCamera(),
    whole = (o: THREE.Object3D): THREE.Scene | null =>
      o instanceof THREE.Scene ? o : o.parent ? whole(o.parent) : null;
  const dressed = async (kind: Kind, k: number) => {
    const worn = clothes(k),
      [map, table, close, away] = await Promise.all([
        sheet(kind.sheet ?? own(kind)),
        motions(kind),
        shape(kind, worn, "near"),
        shape(kind, worn, "far"),
      ]);
    const skull = new THREE.Vector3(...(coats[own(kind)]?.skull ?? [0, 1.65, 0])),
      neck = new THREE.Vector3(...(moves.necks[own(kind)] ?? [0, 0, 0])),
      cut = { value: cutOf(k) },
      head = kind.beast || !ADULT.test(own(kind)) ? null : headOf();
    const body = dress(
        new THREE.MeshStandardMaterial({
          map,
          alphaTest: 0.45,
          alphaToCoverage: head !== null,
          roughness: 0.86,
          side: THREE.DoubleSide,
        }),
        table,
        false,
        skull,
        neck,
        cut,
        kind.beast,
        head,
      ),
      dark = dress(shadow(), table, true, skull, neck, cut, kind.beast);
    const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const own = share(new THREE.BufferGeometry(), g),
        mesh = new THREE.InstancedMesh(own, m, ROOM);
      for (const name of ["act", "wear", "prior"])
        own.setAttribute(
          name,
          new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage),
        );
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    /** The same body once more, bright and through every wall, for whoever may see that. It is made when somebody first asks. */
    const shines = () => {
      const glows = many(
        away,
        dress(
          new THREE.MeshStandardMaterial({
            map,
            alphaTest: 0.45,
            side: THREE.DoubleSide,
            emissive: 0xff7a1a,
            emissiveIntensity: 1.1,
            transparent: true,
            opacity: 0.8,
            depthTest: false,
            depthWrite: false,
            fog: false,
          }),
          table,
          false,
          skull,
          neck,
          cut,
          kind.beast,
        ),
      );
      glows.renderOrder = 8;
      glows.receiveShadow = false;
      return glows;
    };
    const near = many(close, body),
      far = many(away, body),
      shade = many(away, dark),
      all = whole(scene);
    // made ready beside the game: every cut has a program of its own, and the first of its wearers would stop it for a moment
    if (all) await onChip()?.compileAsync(near, ahead, all);
    looks[k] = { fine: null, near, far, shade, shines, glow: null, worn, cut, head, skull, neck };
    await change(k);
  };
  /** The fine face of somebody, the first time that he is close: one more mesh with the same bodies in it. */
  const faces = new Set<number>(),
    faced1 = (k: number, look: Look, head: Head): void => {
      if (faces.has(k)) return;
      faces.add(k);
      Promise.all([fineOf(own(all[k])), sheet(all[k].sheet ?? own(all[k])), motions(all[k])])
        .then(([f, map, table]) => {
          puts(head.fine, f);
          const { size: round1 } = seats.people[own(all[k])]?.skull ?? { size: [0.08, 0.1, 0.1] },
            m = dress(
              new THREE.MeshStandardMaterial({ map, roughness: 0.86, side: THREE.DoubleSide }),
              table,
              false,
              look.skull,
              look.neck,
              look.cut,
              false,
              head,
              true,
            ),
            geometry = share(new THREE.BufferGeometry(), f.geometry),
            mesh = new THREE.InstancedMesh(geometry, m, rows1.most);
          head.fine.uBrow.value.set(
            round1[0],
            round1[1],
            round1[2],
            rimOf(own(all[k]), all[k].suit ?? look.worn ?? ""),
          );
          for (const name of ["act", "wear", "prior", "mood", "mien"])
            geometry.setAttribute(
              name,
              new THREE.InstancedBufferAttribute(new Float32Array(rows1.most * 4), 4).setUsage(THREE.DynamicDrawUsage),
            );
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.frustumCulled = false;
          mesh.receiveShadow = true;
          mesh.count = 0;
          scene.add(mesh);
          // made ready beside the game, or the first face that comes close stops it for a moment
          return Promise.resolve(onChip()?.compileAsync(mesh, ahead, whole(scene))).then(() => {
            look.fine = mesh;
          });
        })
        .catch((e: unknown) => {
          console.warn("a face stays coarse", all[k].id, String(e));
        });
    };
  weather();
  const dressing = new Map<number, Promise<void>>(),
    /** When whoever did not come is asked for again: a phone loses its network for a moment. */ failed = new Map<
      number,
      number
    >();
  const fit = (k: number): Promise<void> => {
    if (looks[k]) return Promise.resolve();
    const waiting = dressing.get(k);
    if (waiting !== undefined) return waiting;
    const next = dressed(all[k], k).finally(() => dressing.delete(k));
    dressing.set(k, next);
    return next;
  };
  const ask = (k: number): boolean => {
    if (
      !all[k] ||
      looks[k] ||
      dressing.has(k) ||
      dressing.size >= limits.peopleRequests ||
      performance.now() < (failed.get(k) ?? 0)
    )
      return false;
    void fit(k).catch((e) => {
      failed.set(k, performance.now() + AGAIN);
      console.warn("no person", all[k].id, String(e));
    });
    return true;
  };
  // The standalone model previews still paint the full catalogue.
  if (!document.getElementById("cover"))
    all.forEach(({ id }, k) => {
      setTimeout(() => {
        void fit(k).catch((e) => console.warn("no person", id, String(e)));
      }, k * 60);
    });
  const first = (): Promise<unknown> =>
    Promise.allSettled(
      ["Female", "Male"]
        .map((which) => all.findIndex(({ id }) => id.startsWith(which)))
        .filter((k) => k >= 0)
        .map(fit),
    );
  const place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  /** So many fine faces at once, those nearest to him: how far the last of them was in the frame before. */
  const close: number[] = [],
    mood: Mood = { lids: 0, mouth: 0, jaw: 0, round: 0, brow: 0, aside: 0, up: 0 },
    met: Met = { far: 0, aside: 0, up: 0 };
  let drawn = -1,
    within1 = REACH,
    nextFace = 0;
  const begin = () => {
    if (drawn === uni.uT.value) return;
    drawn = uni.uT.value;
    weather();
    within1 = close.length > rows1.most ? close.sort((a, b) => a - b)[rows1.most - 1] + 0.01 : REACH;
    close.length = 0;
    for (const l of looks)
      if (l)
        for (const m of [l.near, l.far, l.shade, l.glow, l.fine])
          if (m) {
            m.count = 0;
            m.visible = false;
          }
  };
  const suits = new Map<string, Wear>(),
    wear = (kind: number, seed: number): Wear => {
      if (all[kind].suit) return suits.get(all[kind].id) ?? SERGE;
      if (all[kind].beast) return [0, 0, 0, 0];
      const key = kind * 4096 + (seed & 4095),
        known =
          worn.get(key) ??
          (then
            ? roofed
              ? received(all[kind].id, oldWear(all[kind].id, rows[kind], cold, seed & 4095))
              : oldWear(all[kind].id, rows[kind], cold, seed & 4095)
            : roofed
              ? indoors(wearOf(rows[kind], cold, seed & 4095), seed & 4095)
              : wearOf(rows[kind], cold, seed & 4095));
      worn.set(key, known);
      return known;
    };
  /** An act is its first frame, its length, its frames a second and where it begins. It may add the act it comes from: first frame, length, the frame it is at, and the share that is left of it. */
  const add = (
    m: THREE.InstancedMesh,
    at4: THREE.Matrix4,
    act: ArrayLike<number>,
    coat: number,
    accent: number,
    leather: number,
    extra: number,
  ): void => {
    if (m.count >= m.instanceMatrix.count) return;
    const now = m.geometry.attributes.act as THREE.BufferAttribute,
      own = m.geometry.attributes.wear as THREE.BufferAttribute,
      prior = m.geometry.attributes.prior as THREE.BufferAttribute;
    m.setMatrixAt(m.count, at4);
    now.setXYZW(m.count, act[0], act[1], act[2], act[3]);
    own.setXYZW(m.count, coat, accent, leather, extra);
    prior.setXYZW(m.count, act[4] ?? 0, act[5] ?? 1, act[6] ?? 0, act[7] ?? 0);
    m.count += 1;
    m.visible = true;
    sendRows(m.instanceMatrix, m.count);
    sendRows(now, m.count);
    sendRows(own, m.count);
    sendRows(prior, m.count);
  };
  const set = (
    kind: number,
    x: number,
    y: number,
    at4: THREE.Matrix4,
    act: ArrayLike<number>,
    seed = 0,
    helmet = false,
    gazing = 0,
    ill = 0,
    swims: Wear | null = null,
    shaded = true,
    grey = false,
    /** How far the pose itself turns the head to the left. */ turned = 0,
    /** From close by too he is drawn as across the street, for there are finer ones before him. */ plain = false,
  ) => {
    const look = looks[kind],
      ex = x - me.x,
      ey = y - me.y,
      far = Math.hypot(ex, ey);
    if (far > 6 && (ex * Math.cos(me.look) + ey * Math.sin(me.look)) / far < 0.25) return;
    if (!look) {
      ask(kind);
      return;
    }
    if (ill && !all[kind].beast) plagued();
    const [coat, accent, leather, pieces] = swims ?? wear(kind, seed),
      on = helmet ? pieces & ~WORN.hat : pieces;
    const extra = packedLook(on, gazing) + ILL * Math.round(ill * 7) + (grey ? GREY : 0);
    const away = far + me.lift;
    if (look.head && !plain && away < REACH && mayFace()) {
      if (away <= within1 && (faces.has(kind) || performance.now() >= nextFace)) {
        if (!faces.has(kind)) nextFace = performance.now() + limits.newFaceMs;
        lends(own(all[kind]), look.head);
        faced1(kind, look, look.head);
      }
      close.push(away);
    }
    const { fine } = look,
      fined = fine && !plain && away < within1 && fine.count < rows1.most;
    const mesh = away < NEAR && !plain ? look.near : look.far,
      before = mesh.count;
    add(mesh, at4, act, coat, accent, leather, fined ? extra + BARE : extra);
    if (fined) {
      const e = at4.elements,
        face = Math.atan2(-e[10], e[8]),
        high = look.neck.y * Math.hypot(e[4], e[5], e[6]) + 0.1;
      met.far = far;
      met.aside = wrap(Math.atan2(-ey, -ex) - face - gazing - turned);
      met.up = Math.atan2(me.lift + EYES - high, Math.max(0.6, far));
      moodOf(
        uni.uT.value,
        seed,
        me.lift < 3 ? met : null,
        talking(uni.uT.value, { own: seed, x, y }, act[0] === all[kind].acts.talk?.[0], uttered()),
        mood,
      );
      const { mood: a, mien: b } = fine.geometry.attributes as Record<string, THREE.BufferAttribute>;
      a.setXYZW(fine.count, mood.lids, mood.mouth, mood.jaw, mood.round);
      b.setXYZW(fine.count, mood.brow, mood.aside, mood.up, 0);
      add(fine, at4, act, coat, accent, leather, extra);
      sendRows(a, fine.count);
      sendRows(b, fine.count);
    }
    if (shaded && far < 70) add(look.shade, at4, act, coat, accent, leather, extra);
    return mesh.count > before && (all[kind].suit || look.worn) ? CUTS[look.cut.value] : undefined;
  };
  /** Shown through the walls, however far. */
  const shine = (
    kind: number,
    at4: THREE.Matrix4,
    act: ArrayLike<number>,
    [coat, accent, leather, pieces]: Wear,
  ): void => {
    const look = looks[kind];
    if (look) add((look.glow ??= look.shines()), at4, act, coat, accent, leather, packedLook(pieces, 0));
  };
  /** Where a bone has moved the body to, between two frames. */
  const bone = (kind: number, which: number, act: ArrayLike<number>, to: THREE.Matrix4): THREE.Matrix4 | null => {
    const { bones } = all[kind],
      poses = still.get(sort(own(all[kind]))),
      e = to.elements,
      f = uni.uT.value * act[2] + act[3],
      i = Math.floor(f),
      part = f - i;
    if (!poses) return null;
    e.fill(0);
    e[15] = 1;
    for (const [k, share] of [
      [i, 1 - part],
      [i + 1, part],
    ]) {
      const o = ((act[0] + (((k % act[1]) + act[1]) % act[1])) * bones + which) * 12;
      for (let q = 0; q < 12; q += 1)
        e[(q % 4) * 4 + Math.floor(q / 4)] += share * THREE.DataUtils.fromHalfFloat(poses[o + q]);
    }
    return to;
  };
  const joint = new THREE.Matrix4(),
    palm = (kind: number, right: boolean, act: ArrayLike<number>, to: THREE.Vector3): THREE.Vector3 | null => {
      const [which, x, y, z] = moves.palms[own(all[kind])][right ? 1 : 0],
        now = bone(kind, which, act, joint);
      return now && to.set(x, y, z).applyMatrix4(now);
    };
  /** One of our bodies in a uniform or in a coat of a given colour. It keeps the face, the movements and the skin of that body, and never changes with the weather. */
  const hire = async (
    body: string,
    suit: string,
    coat?: { cut: string; wear: Wear; sheet?: string },
    /** Another trade in the same model has a name of its own. */ as = suit,
  ): Promise<string> => {
    const id = `${body}-${as}`,
      base = all.find((k) => k.id === body);
    if (!base) throw new Error(`nobody called ${body}`);
    if (coat) suits.set(id, coat.wear);
    if (all.some((k) => k.id === id)) return id;
    rows.push({ cut: coat?.cut ?? "serge" });
    looks.push(null);
    const k = all.push({ ...base, id, body, suit, sheet: coat?.sheet, acts: { ...base.acts } }) - 1;
    await fit(k);
    return id;
  };
  /** An animal somebody rides: drawn like a person, with the movements in its own file. */
  const beast = async (id: string): Promise<number> => {
    const known = all.findIndex((k) => k.id === id);
    if (known >= 0) return known;
    const { bones, frames, acts, far } = await json<Pick<Kind, "bones" | "frames" | "acts" | "far">>(
      `/models/folk/${id}.json`,
    );
    rows.push({ cut: far ? "hide" : "parka" });
    looks.push(null);
    const k = all.push({ id, bones, frames, acts, far, tall: 1, beast: true }) - 1;
    await fit(k);
    return k;
  };
  return {
    all,
    swimsuit,
    born,
    hire,
    beast,
    ask,
    first,
    list: all.slice(0, grown.length),
    grown: grown.length,
    seats,
    perched: moves.perched,
    /** The joint of the head, and how the skull lies on it. */ neck: (
      kind: number,
    ): readonly [number, number, number] | undefined => moves.necks[own(all[kind])],
    skull: (kind: number): Seat["skull"] | undefined => seats.people[own(all[kind])]?.skull,
    learn,
    lend,
    /** Whether a body has come and can be drawn. */ there: (kind: number): boolean => Boolean(looks[kind]),
    /** More poses for the skeleton of this body, and the row where they begin. */ adds: (
      name: string,
      kind: number,
      rows: ArrayBuffer,
    ): Promise<number> => longer(name, all[kind], () => Promise.resolve(rows)),
    begin,
    set,
    shine,
    palm,
    bone,
    coated: (kind: number): boolean => Boolean(looks[kind]?.worn),
    put: (
      kind: number,
      x: number,
      y: number,
      z: number,
      face: number,
      tall: number,
      act: ArrayLike<number>,
      seed = 0,
      look = 0,
      ill = 0,
      grey = false,
    ) => {
      return set(
        kind,
        x,
        y,
        place.compose(at.set(x, z, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall)),
        act,
        seed,
        false,
        look,
        ill,
        null,
        true,
        grey,
      );
    },
  };
};
export type Company = ReturnType<typeof bodies>;
export const AGAIN = 8000;
const known = new WeakMap<THREE.Scene, Promise<Company>>(),
  json = <T>(url: string): Promise<T> =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return r.json() as Promise<T>;
    });
export const company = (scene: THREE.Scene, roofed = false): Promise<Company> => {
  const made =
    known.get(scene) ??
    Promise.all([
      json<Kind[]>("/models/folk/index.json"),
      json<Kind[]>("/models/folk/young.json"),
      json<Seats>("/models/folk/seats.json"),
      json<Coats>("/models/folk/coat-3.json"),
      json<Moves>(`/models/folk/${MOVES}.json`),
    ]).then((all) => bodies(scene, ...all, roofed));
  if (!known.has(scene))
    made.catch(() => {
      known.delete(scene);
    });
  known.set(scene, made);
  return made;
};
