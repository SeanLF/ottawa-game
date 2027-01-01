import { attribute, int, ivec2, instanceIndex, texture, textureLoad, uniform, vec2 } from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { bonesIn } from "../draw/blocks/pose.ts";
import { features } from "./expression.ts";
import { crowdPose } from "./person-pose.ts";
import { personSurface } from "./person-surface.ts";
import { moves as casting } from "../draw/blocks/moves.ts";
import { bytesOf, modelOf } from "../packed/binary";
import * as THREE from "three";
import type { TextureNode } from "three/webgpu";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, uni } from "../core/core";
import { sheet } from "./closet";
import { share } from "./columns.ts";
import { once } from "./once";
import {
  BARE,
  chillOf,
  coated,
  CUTS,
  GREY,
  ILL,
  indoors,
  olden,
  oldWear,
  received,
  robed,
  rimOf,
  rowOf,
  SERGE,
  coatOf,
  swimsuit,
  type Wear,
  wearOf,
  WORN,
} from "./clothes";
import { packedLook, wrap } from "./gaze";
import { talking, uttered } from "./tongue.ts";
import type { Rows } from "./motion";
import { past } from "../core/past";
import { sendRows } from "../draw/rows";
import { clears, FACES, faces as lent, puts } from "./fine";
import { faceOf } from "./face-share.ts";
import heads from "./heads.json";
import { type Head, headOf, leaves, lends, REACH } from "./heads";
import { crowds } from "./crowds.ts";
import { nearest, type User } from "./lent.ts";
import { type Met, type Mood, moodOf } from "./mood";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import limits from "../visit/limits.json";

type Motions = TextureNode & { value: THREE.DataTexture };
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
  near: THREE.InstancedMesh;
  fine: THREE.InstancedMesh | null;
  far: THREE.InstancedMesh;
  worn: string | null;
  cut: { value: number };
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
  suit?: string;
  sheet?: string;
  beast?: true;
  far?: boolean;
}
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
interface Person {
  map: THREE.Texture;
  table: Motions;
  skull: THREE.Vector3;
  neck: THREE.Vector3;
  cut: { value: number };
  head: Head | null;
  faceMood?: THREE.DataTexture;
}
const EMPTY = headOf();
const personOf = (o: THREE.Object3D): Person => o.userData.person as Person;
const each = <T>(node: T, get: (own: Person) => unknown): T =>
  (node as { onObjectUpdate: (f: (drawn: { object: THREE.Object3D }) => unknown) => T }).onObjectUpdate(({ object }) =>
    get(personOf(object)),
  );
const dress = (
  name: string,
  first: Person,
  {
    beast = false,
    faced = false,
    glow = false,
    fine,
  }: { beast?: boolean; faced?: boolean; glow?: boolean; fine?: Head },
) => {
  const act = attribute<"vec4">("act", "vec4"),
    prior = attribute<"vec4">("prior", "vec4"),
    wear = attribute<"vec4">("wear", "vec4"),
    bones = bonesIn(each(texture(first.table.value), ({ table }) => table.value)),
    neck = each(uniform(new THREE.Vector3()), (own) => own.neck),
    detail =
      fine && first.faceMood
        ? features(
            {
              uGoes: each(texture(fine.fine.uGoes.value), (own) => (own.head ?? EMPTY).fine.uGoes.value),
              uFrom: each(uniform(0, "int"), (own) => (own.head ?? EMPTY).fine.uFrom.value),
              uBalls: [
                each(uniform(new THREE.Vector4()), (own) => (own.head ?? EMPTY).fine.uBalls.value[0]),
                each(uniform(new THREE.Vector4()), (own) => (own.head ?? EMPTY).fine.uBalls.value[1]),
              ],
              uBrow: each(uniform(new THREE.Vector4()), (own) => (own.head ?? EMPTY).fine.uBrow.value),
              kind: vec2(attribute<"vec4">("joints", "vec4").w, attribute<"vec4">("shares", "vec4").w),
            } as unknown as Parameters<typeof features>[0],
            textureLoad(
              each(texture(first.faceMood), (own) => own.faceMood ?? (first.faceMood as THREE.DataTexture)),
              ivec2(int(instanceIndex), 0),
            ) as unknown as Parameters<typeof features>[1],
            textureLoad(
              each(texture(first.faceMood), (own) => own.faceMood ?? (first.faceMood as THREE.DataTexture)),
              ivec2(int(instanceIndex), 1),
            ) as unknown as Parameters<typeof features>[2],
          )
        : undefined;
  return personSurface(name, {
    map: each(texture(first.map), ({ map }) => map),
    wear,
    marks: () => ({
      garb: attribute<"vec4">("joints", "vec4").w,
      puff: attribute<"vec4">("shares", "vec4").w,
    }),
    skull: each(uniform(new THREE.Vector3()), ({ skull }) => skull),
    cut: each(uniform(0), ({ cut }) => cut.value),
    beast,
    head: faced ? (o) => personOf(o).head ?? EMPTY : null,
    detail,
    glow,
    cabin: !beast,
    pose: (p, n, garb, puff) =>
      crowdPose({
        bones,
        beat: act,
        prior,
        frame: now.time.mul(act.z).add(act.w),
        neck,
        wear,
        p,
        n,
        garb,
        puff,
        beast,
      }),
  });
};
const suits = new Map<string, ReturnType<typeof dress>>();
const suitOf = (first: Person, of: { beast: boolean; faced: boolean; glow: boolean }): ReturnType<typeof dress> => {
  const name = ["person", of.beast && "beast", of.faced && "faced", of.glow && "glow"].filter(Boolean).join(" "),
    had = suits.get(name) ?? dress(name, first, of);
  suits.set(name, had);
  return had;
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
const ROWS = ["act", "wear", "prior"];
const ends = (mesh: THREE.InstancedMesh): void => {
  const { geometry } = mesh;
  mesh.removeFromParent();
  for (const name of Object.keys(geometry.attributes)) if (!ROWS.includes(name)) geometry.deleteAttribute(name);
  geometry.setIndex(null).dispose();
  mesh.dispose();
};
const instanceRows = (mesh: THREE.InstancedMesh, names: string[]) => {
  const stride = 4 * names.length;
  const rows = new THREE.InstancedInterleavedBuffer(new Float32Array(mesh.instanceMatrix.count * stride), stride);
  names.forEach((name, i) => mesh.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(rows, 4, i * 4)));
};

const bodies = (
  scene: THREE.Scene,
  grown: Kind[],
  young: Kind[],
  seats: Seats,
  coats: Coats,
  moves: Moves,
  roofed: boolean,
  bygone: () => boolean,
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
  let over = false;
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
  const motions = (kind: Kind): Promise<Motions> =>
    kind.beast
      ? once(
          `motions ${kind.id}`,
          async () => texture(tableOf(kind, new Uint16Array(await raw(`/models/folk/${kind.id}.bones`)))) as Motions,
        )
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
            return texture(tableOf(kind, poses)) as Motions;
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
  const lend = async (count: number): Promise<Loan> => {
    const lots = new Map<string, { table: Motions; free: number[]; wide: number }>();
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
    then = bygone();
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
    look.cut.value = cutOf(k);
    look.head?.fine.uBrow.value.setW(rimOf(own(all[k]), all[k].suit ?? worn));
    for (const [m, g] of [
      [look.near, close],
      [look.far, away],
    ] as const)
      share(m.geometry, g);
  };
  const weather = () => {
    const { month } = world.get(),
      { snow } = skies(),
      now = `${month},${snow > 0.3},${bygone()}`;
    if (now === asked) return;
    asked = now;
    then = bygone();
    cold = then && roofed ? 0 : chillOf(month, snow);
    worn.clear();
    all.forEach((kind, k) => {
      change(k).catch((e) => {
        console.warn("no clothes", kind.id, String(e));
      });
    });
  };
  const dressed = async (kind: Kind, k: number) => {
    const worn = clothes(k),
      [map, table, close, away] = await Promise.all([
        sheet(kind.sheet ?? own(kind)),
        motions(kind),
        shape(kind, worn, "near"),
        shape(kind, worn, "far"),
      ]);
    if (over) return;
    const skull = new THREE.Vector3(...(coats[own(kind)]?.skull ?? [0, 1.65, 0])),
      neck = new THREE.Vector3(...(moves.necks[own(kind)] ?? [0, 0, 0])),
      cut = { value: cutOf(k) },
      head = kind.beast || !ADULT.test(own(kind)) ? null : headOf();
    const beast = kind.beast ?? false,
      person: Person = { map, table, skull, neck, cut, head },
      body = suitOf(person, { beast, faced: Boolean(head), glow: false });
    const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const own = share(new THREE.BufferGeometry(), g),
        mesh = new THREE.InstancedMesh(own, m, ROOM);
      mesh.name = kind.id;
      mesh.userData.person = person;
      instanceRows(mesh, ROWS);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      if (!m.transparent) casting(mesh);
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    const shines = () => {
      const glows = many(away, suitOf(person, { beast, faced: false, glow: true }));
      glows.renderOrder = 8;
      glows.receiveShadow = false;
      return glows;
    };
    const near = many(close, body),
      far = many(away, body);
    looks[k] = { fine: null, near, far, shines, glow: null, worn, cut, head, skull, neck };
    await change(k);
  };
  const faces = new Map<number, User>(),
    left: (() => void)[] = [],
    faced1 = (k: number, look: Look, head: Head): boolean => {
      let stays = true;
      const free = (): boolean => !look.fine?.userData.asked || head.fine.uGoes.value.userData.sent === true;
      const leave = (done: () => void): void => {
        const drop = (): void => {
          stays = false;
          faces.delete(k);
          clears(head.fine);
          if (look.fine) {
            scene.remove(look.fine);
            look.fine.geometry.dispose();
            look.fine.dispose();
            personOf(look.fine).faceMood?.dispose();
            look.fine = null;
          }
          done();
        };
        if (drawn === uni.uT.value) left.push(drop);
        else drop();
      };
      const user = { free, leave },
        face = lent.borrow(own(all[k]), performance.now(), user);
      if (!face) return false;
      faces.set(k, user);
      Promise.all([face, sheet(all[k].sheet ?? own(all[k])), motions(all[k])])
        .then(([f, map, table]) => {
          if (!stays) return;
          puts(head.fine, f);
          const { size: round1 } = seats.people[own(all[k])]?.skull ?? { size: [0.08, 0.1, 0.1] },
            faceMood = new THREE.DataTexture(
              new Uint16Array(rows1.most * 8),
              rows1.most,
              2,
              THREE.RGBAFormat,
              THREE.HalfFloatType,
            ),
            person: Person = { map, table, skull: look.skull, neck: look.neck, cut: look.cut, head, faceMood },
            m = faceOf(person, head, (first, own) => dress("person face", first, { faced: true, fine: own })),
            geometry = share(new THREE.BufferGeometry(), f.geometry),
            mesh = new THREE.InstancedMesh(geometry, m, rows1.most);
          faceMood.magFilter = faceMood.minFilter = THREE.NearestFilter;
          faceMood.needsUpdate = true;
          mesh.userData.person = person;
          head.fine.uBrow.value.set(
            round1[0],
            round1[1],
            round1[2],
            rimOf(own(all[k]), all[k].suit ?? look.worn ?? ""),
          );
          instanceRows(mesh, ROWS);
          mesh.frustumCulled = false;
          mesh.receiveShadow = true;
          casting(mesh);
          mesh.count = 0;
          scene.add(mesh);
          look.fine = mesh;
        })
        .catch((e: unknown) => {
          console.warn("a face stays coarse", all[k].id, String(e));
        });
      return true;
    };
  weather();
  const dressing = new Map<number, Promise<void>>(),
    failed = new Map<number, number>();
  const fit = (k: number): Promise<void> => {
    if (over || looks[k]) return Promise.resolve();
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
  const close: number[] = [],
    near = new Map<string, number>(),
    mood: Mood = { lids: 0, mouth: 0, jaw: 0, round: 0, brow: 0, aside: 0, up: 0 },
    met: Met = { far: 0, aside: 0, up: 0 };
  let drawn = -1,
    within1 = REACH,
    within2 = REACH,
    nextFace = 0;
  const begin = () => {
    if (drawn === uni.uT.value) return;
    for (const drop of left.splice(0)) drop();
    drawn = uni.uT.value;
    weather();
    within1 = close.length > rows1.most ? close.sort((a, b) => a - b)[rows1.most - 1] + 0.01 : REACH;
    close.length = 0;
    within2 = nearest(near.values(), FACES);
    near.clear();
    for (const l of looks)
      if (l)
        for (const m of [l.near, l.far, l.glow, l.fine])
          if (m) {
            m.count = 0;
            m.visible = false;
          }
  };
  const suits = new Map<string, Wear>(),
    wear = (kind: number, seed: number, robe = false): Wear => {
      if (all[kind].suit) return suits.get(all[kind].id) ?? SERGE;
      if (all[kind].beast) return [0, 0, 0, 0];
      const key = (kind * 2 + (robe ? 1 : 0)) * 4096 + (seed & 4095),
        known =
          worn.get(key) ??
          (then
            ? roofed
              ? received(all[kind].id, oldWear(all[kind].id, rows[kind], cold, seed & 4095))
              : oldWear(all[kind].id, rows[kind], cold, seed & 4095)
            : roofed
              ? indoors(wearOf(rows[kind], cold, seed & 4095), seed & 4095)
              : wearOf(rows[kind], cold, seed & 4095)),
        dressed = robe ? robed(known) : known;
      worn.set(key, dressed);
      return dressed;
    };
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
    const now = m.geometry.attributes.act as THREE.InterleavedBufferAttribute,
      own = m.geometry.attributes.wear as THREE.InterleavedBufferAttribute,
      prior = m.geometry.attributes.prior as THREE.InterleavedBufferAttribute;
    m.setMatrixAt(m.count, at4);
    now.setXYZW(m.count, act[0], act[1], act[2], act[3]);
    own.setXYZW(m.count, coat, accent, leather, extra);
    prior.setXYZW(m.count, act[4] ?? 0, act[5] ?? 1, act[6] ?? 0, act[7] ?? 0);
    m.count += 1;
    m.visible = true;
    sendRows(m.instanceMatrix, m.count);
    sendRows(now.data, m.count);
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
    _shaded = true,
    grey = false,
    turned = 0,
    plain = false,
    robe = false,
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
    const [coat, accent, leather, pieces] = swims ?? wear(kind, seed, robe),
      on = helmet ? pieces & ~WORN.hat : pieces;
    const extra = packedLook(on, gazing) + ILL * Math.round(ill * 7) + (grey ? GREY : 0);
    const away = far + me.lift;
    if (look.head && !plain && away < REACH && mayFace()) {
      const id = own(all[kind]),
        now = performance.now();
      near.set(id, Math.min(away, near.get(id) ?? away));
      if (away <= within1 && away <= within2) {
        lent.wants(id, now);
        if (!faces.has(kind) && now >= nextFace && faced1(kind, look, look.head)) nextFace = now + limits.newFaceMs;
        if (faces.has(kind)) lends(id, look.head);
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
      const faceMood = (fine.userData.person as Person).faceMood as THREE.DataTexture,
        cells = faceMood.image.data as Uint16Array,
        half = THREE.DataUtils.toHalfFloat,
        row = fine.count * 4,
        mienRow = rows1.most * 4 + row;
      cells[row] = half(mood.lids);
      cells[row + 1] = half(mood.mouth);
      cells[row + 2] = half(mood.jaw);
      cells[row + 3] = half(mood.round);
      cells[mienRow] = half(mood.brow);
      cells[mienRow + 1] = half(mood.aside);
      cells[mienRow + 2] = half(mood.up);
      cells[mienRow + 3] = 0;
      faceMood.needsUpdate = true;
      fine.userData.asked = true;
      add(fine, at4, act, coat, accent, leather, extra);
    }
    return mesh.count > before && (all[kind].suit || look.worn) ? CUTS[look.cut.value] : undefined;
  };
  const shine = (
    kind: number,
    at4: THREE.Matrix4,
    act: ArrayLike<number>,
    [coat, accent, leather, pieces]: Wear,
  ): void => {
    const look = looks[kind];
    if (look) add((look.glow ??= look.shines()), at4, act, coat, accent, leather, packedLook(pieces, 0));
  };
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
  const hire = async (
    body: string,
    suit: string,
    coat?: { cut: string; wear: Wear; sheet?: string },
    as = suit,
  ): Promise<string> => {
    const id = `${body}-${as}`,
      base = all.find((k) => k.id === body);
    if (!base) throw new Error(`nobody called ${body}`);
    const worn = coat ?? coatOf(suit);
    if (worn) suits.set(id, worn.wear);
    if (all.some((k) => k.id === id)) return id;
    rows.push({ cut: worn?.cut ?? "serge" });
    looks.push(null);
    const k = all.push({ ...base, id, body, suit, sheet: coat?.sheet, acts: { ...base.acts } }) - 1;
    await fit(k);
    return id;
  };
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
    ends: (): void => {
      over = true;
      for (const [k, user] of [...faces]) lent.back(own(all[k]), user);
      for (const drop of left.splice(0)) drop();
      looks.forEach((look, k) => {
        if (!look) return;
        if (look.head) leaves(own(all[k]), look.head);
        for (const mesh of [look.near, look.far, look.glow]) if (mesh) ends(mesh);
        looks[k] = null;
      });
    },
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
    neck: (kind: number): readonly [number, number, number] | undefined => moves.necks[own(all[kind])],
    skull: (kind: number): Seat["skull"] | undefined => seats.people[own(all[kind])]?.skull,
    learn,
    lend,
    there: (kind: number): boolean => Boolean(looks[kind]),
    adds: (name: string, kind: number, rows: ArrayBuffer): Promise<number> =>
      longer(name, all[kind], () => Promise.resolve(rows)),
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
      robe = false,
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
        0,
        false,
        robe,
      );
    },
  };
};
export type Company = ReturnType<typeof bodies>;
export const AGAIN = 8000;
const json = <T>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.json() as Promise<T>;
  });
export const company = (scene: THREE.Scene, roofed = false, bygone = past): Promise<Company> =>
  crowds.of(scene, "people", () =>
    Promise.all([
      json<Kind[]>("/models/folk/index.json"),
      json<Kind[]>("/models/folk/young.json"),
      json<Seats>("/models/folk/seats.json"),
      json<Coats>("/models/folk/coat-3.json"),
      json<Moves>(`/models/folk/${MOVES}.json`),
    ]).then((all) => bodies(scene, ...all, roofed, bygone)),
  );
