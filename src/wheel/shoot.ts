import { COSTUMES, type Outfit, OUTFITS } from "../you/costumes.ts";
import { boat } from "../water/boats";
import { letters } from "../water/police";
import { isBoat } from "../water/helm";
import { busModels } from "../transit/take";
import { WORKS_LIST } from "../street/works";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import "../winter/season";
import { company } from "../people/bodies";
import { drain, lifts, me, uni } from "../core/core";
import { drawers as flights } from "../fly";
import { caped } from "../fly/caped.ts";
import { type Fly, flyers } from "../fly/flight.ts";
import type { Drawer, Riding } from "../player/cycle";
import { mixer, type Sheet } from "../emotes/mixer.ts";
import { type Move, rows as moves } from "../emotes/rows.ts";
import { MINE } from "../people/mine.ts";
import { type Act, figure, HEAD } from "../player/figure";
import { MOVES } from "../player/gait.ts";
import { fauna } from "../wild/draw.ts";
import type { Kind as Beast } from "../wild/loft.ts";
import { poseOf, type Stance } from "../wild/pose.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { drawers } from "../rides";
import { marker, mask } from "../games/paintball/kit.ts";
import { skulls } from "../player/helmet";
import type { BladeId } from "../melee/blades.ts";
import { type GunId, isGun } from "../games/zombies/guns.ts";
import { made as guns, metal as steel } from "../games/zombies/made.ts";
import { moving } from "../games/zombies/weapon";
import { shapes, stuff } from "../melee/shapes";
import { jet } from "../planes/jet";
import { firstOf, type Own } from "../taking/garage.ts";
import { KINDS as PLANES } from "../planes/hull.ts";
import { rides } from "../taking/taking.ts";
import { garage, packed, type Vehicle as Make } from "../traffic/wheels";
import { lever } from "../traffic/crawler.ts";
import { world } from "../core/world";
import { lookOf } from "../you/look.ts";
import { ages, facesAt } from "../you/ages.ts";
import { type Body, choices, outfitted, ready, type Recipe, settled } from "../you/recipe.ts";

/** Makes the wheel's pictures out of the city's own models: run src/wheel/shoot.py. */
const SIZE = 512,
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.append(renderer.domElement);
lifts(renderer);
setInterval(() => {
  drain(24, 1e9);
}, 16);
const air = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture,
  wait = (ms: number) =>
    new Promise((done) => {
      setTimeout(done, ms);
    });
export const stage = () => {
  const scene = new THREE.Scene(),
    lamp = new THREE.DirectionalLight(0xfff0dc, 2.4);
  scene.environment = air;
  scene.environmentIntensity = 0.95;
  lamp.position.set(3, 8, 6);
  scene.add(lamp);
  return scene;
};
const shut = (scene: THREE.Scene) => {
  scene.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      ([o.material].flat().some((m: THREE.Material) => m instanceof THREE.ShadowMaterial) ||
        ["trail", "dust"].includes(o.name))
    )
      o.layers.set(5);
    if (o instanceof THREE.Points || o instanceof THREE.Line) o.layers.set(5);
  });
};
export const taken = (
  scene: THREE.Scene,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
  wide = 1,
): void => {
  shut(scene);
  const camera = new THREE.OrthographicCamera(
      (-tall / 2) * wide,
      (tall / 2) * wide,
      tall / 2,
      -tall / 2,
      0.1,
      Math.max(40, tall * 3),
    ),
    way = new THREE.Vector3(...eye).normalize();
  camera.position.copy(way.multiplyScalar(Math.max(12, tall))).add(new THREE.Vector3(along, high, 0));
  camera.lookAt(along, high, 0);
  uni.uMe.value.copy(camera.position);
  renderer.render(scene, camera);
};
const shown = async (
  making: (scene: THREE.Scene) => Promise<Drawer>,
  fast: number,
  eye: [number, number, number],
  high: number,
  tall: number,
  month = 7,
  along = 0,
  line = 0,
) => {
  world.set({ month, now: false });
  Object.assign(me, { x: 0, y: 0, look: 0, lift: 0, dream: 0 });
  const scene = stage(),
    draw = await making(scene),
    p: Riding = {
      x: 0,
      y: 0,
      z: 0,
      face: 0,
      lean: 0,
      ahead: 0,
      down: 0,
      jolt: 0,
      nod: 0,
      beat: 0,
      stop: 0,
      on: null,
      bend: 0,
      line,
      under: () => 0,
    };
  for (let k = 0; k < 60; k += 1) {
    uni.uT.value += 1 / 60;
    Object.assign(p, { ahead: fast });
    draw(1 / 60, p);
    await wait(16);
  }
  taken(scene, eye, high, tall, along);
};
const ride = (id: Vehicle, ...how: Parameters<typeof shown> extends [unknown, unknown, ...infer R] ? R : never) =>
  shown((scene) => drawers[rows[id].draw](scene, rows[id]), rows[id].cruise * 0.6, ...how);
const flyer = (
  id: Fly,
  fast: number,
  ...how: Parameters<typeof shown> extends [unknown, unknown, ...infer R] ? R : never
) => shown((scene) => flights[id](scene, flyers[id]), fast, ...how);
/** Something from the street in its own colour, as a slot of the garage gives it to him: a cart with its horse, everything else with nobody in it. */
const own = async (
  id: string,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
  one2?: Own,
): Promise<void> => {
  const { model, paint } = one2 ?? firstOf(id) ?? { model: "", paint: "" },
    row = rows[rides.takes[model]?.ride as Vehicle];
  if (isBoat(model)) {
    const scene = stage(),
      mesh = boat(model, 1);
    mesh.count = 1;
    mesh.setMatrixAt(0, new THREE.Matrix4());
    scene.add(mesh);
    if (model === "police-boat") scene.add(letters());
    taken(scene, eye, high, tall, along);
    return;
  }
  if (!row) {
    const { now } = jet;
    jet.now = {
      id: -1,
      kind: Math.max(
        0,
        PLANES.findIndex((k) => k.says === model),
      ),
      coat: 0.3,
      x: 0,
      y: 0,
      z: 0,
      way: 0,
    };
    await flyer("jet", 0, eye, high, tall, 7, along);
    jet.now = now;
    return;
  }
  if (row.draw === "carriage") {
    await shown(
      (scene) => drawers.carriage(scene, { ...row, model, paint }),
      row.cruise * 0.6,
      eye,
      high,
      tall,
      7,
      along,
    );
    return;
  }
  const lists = await Promise.all(
      ["index", "school-1", "police-1", "rescue-1", WORKS_LIST, "machines-4", "small-4"].map(
        async (name) => (await (await fetch(`/models/rides/${name}.json`)).json()) as Make[],
      ),
    ),
    one = [...lists.flat(), ...busModels].find((v) => v.id === model);
  if (!one) throw new Error(`no ${model}`);
  const scene = stage(),
    { cars, shapeAt } = await garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [one], 1, false);
  cars.setGeometryIdAt(0, shapeAt[0]);
  cars.setVisibleAt(0, true);
  cars.setMatrixAt(0, new THREE.Matrix4().makeRotationY(Math.PI / 2));
  cars.setColorAt(
    0,
    new THREE.Vector4(
      packed(new THREE.Color(paint)),
      0,
      0,
      row.draw === "none" ? lever(false, 0.4) : 0,
    ) as unknown as THREE.Color,
  );
  taken(scene, eye, high, tall, along);
};
/** Somebody of the city in the middle of something. */
const body = async (
  who: string,
  act: string,
  lesson: string,
  row: number,
  face: number,
  ill: number,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
) => {
  world.set({ month: 7, now: false });
  Object.assign(me, { x: 0, y: 0, look: 0, lift: 0, dream: 0 });
  const scene = stage(),
    town = await company(scene),
    one = town.list.findIndex((k) => k.id === who);
  while (scene.children.filter((o) => o instanceof THREE.InstancedMesh).length < town.list.length * 3) await wait(100);
  if (lesson) await town.learn(lesson);
  for (let k = 0; k < 40; k += 1) {
    uni.uT.value += 1 / 60;
    town.begin();
    town.put(one, 0, 0, 0, face, 1, [town.list[one].acts[act][0], town.list[one].acts[act][1], 0, row], 0, 0, ill);
    await wait(16);
  }
  if (act === "paint-aim") {
    const r = await fetch("/models/folk/paintball-1-gear.json"),
      gear = (await r.json()) as Record<string, Record<string, (number[] | null)[][]>>,
      { skull } = (await skulls())[who],
      [gun, head] = gear[who.replace(/_\d+$/, "")][act][row],
      root = new THREE.Matrix4().makeRotationY(face + Math.PI / 2);
    const wears = (
      g: THREE.BufferGeometry,
      m: number[] | null,
      at?: readonly number[],
      size?: readonly number[],
    ): void => {
      if (!m) return;
      const mesh = new THREE.Mesh(
          g,
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }),
        ),
        turn = new THREE.Quaternion(m[3], m[4], m[5], m[6]),
        place = new THREE.Vector3(m[0], m[1], m[2]);
      if (at) place.add(new THREE.Vector3(...(at as [number, number, number])).applyQuaternion(turn));
      mesh.matrixAutoUpdate = false;
      mesh.matrix
        .compose(
          place,
          turn,
          size ? new THREE.Vector3(...(size as [number, number, number])) : new THREE.Vector3(1, 1, 1),
        )
        .premultiply(root);
      scene.add(mesh);
    };
    wears(marker(), gun);
    wears(mask(), head, skull.at, skull.size);
  }
  taken(scene, eye, high, tall, along);
};
const thing = async (
  url: string,
  turn: number,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
) => {
  const scene = stage(),
    { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  model.traverse((o) => {
    if (o instanceof THREE.Mesh)
      o.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.35,
        side: THREE.DoubleSide,
      });
  });
  model.rotation.y = turn;
  scene.add(model);
  taken(scene, eye, high, tall, along);
};
/** What he swings, made in code and laid across the picture. */
const blade = async (id: BladeId, turn: number, high: number, tall: number) => {
  const scene = stage(),
    mesh = new THREE.Mesh(shapes[id](), stuff());
  mesh.rotation.set(0, Math.PI / 2, turn, "ZYX");
  mesh.position.set(Math.sin(turn) * 0.45, -Math.cos(turn) * 0.45, 0);
  scene.add(mesh);
  taken(scene, [0.12, 0.2, 1], high, tall);
};
/** A weapon that is made in code, across the picture and as large as it goes. From its side, unless `face` turns it: 0 shows it from ahead. */
const made = async (id: GunId | BladeId, face = Math.PI / 2) => {
  const shape = isGun(id) ? guns[id] : shapes[id];
  if (!shape) throw new Error(`${id} comes from a file`);
  const scene = stage(),
    mesh = new THREE.Mesh(
      shape(),
      isGun(id) ? moving(steel(), { value: 0 }, { value: new THREE.Vector4() }, true) : stuff(),
    ),
    box = new THREE.Box3(),
    mid = new THREE.Vector3(),
    size = new THREE.Vector3();
  mesh.rotation.set(0, face, isGun(id) ? 0.52 : -0.79, "ZYX");
  scene.add(mesh);
  box.setFromObject(mesh, true).getCenter(mid);
  mesh.position.sub(mid);
  box.getSize(size);
  taken(scene, [0.12, 0.2, 1], 0, Math.max(size.x, size.y) * 1.08);
};
/** His own hand as a finger gun, from the thumb's side; what hangs on other bones is left out. */
const hand = async () => {
  const scene = stage(),
    look = await lookOf(ready("Male_Adult_08")),
    { scene: model } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync("/models/folk/arms-5-finger.glb"),
    box = new THREE.Box3(),
    mid = new THREE.Vector3(),
    size = new THREE.Vector3();
  let g: THREE.BufferGeometry | null = null;
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) g = (o.geometry as THREE.BufferGeometry).clone();
  });
  if (!g) throw new Error("no hand");
  const own = g as THREE.BufferGeometry,
    joints = own.getAttribute("skinIndex"),
    shares = own.getAttribute("skinWeight"),
    from = own.index as THREE.BufferAttribute,
    on = (k: number): boolean => {
      let much = 0;
      for (let q = 0; q < 4; q += 1) if (joints.getComponent(k, q) === 7) much += shares.getComponent(k, q);
      return much > 0.45;
    },
    kept: number[] = [];
  for (let k = 0; k < from.count; k += 3) {
    const t = [0, 1, 2].map((q) => from.getX(k + q));
    if (t.every(on)) kept.push(...t);
  }
  own.setIndex(kept);
  /** At rest the arm hangs: the fingers go to +x, the thumb up. */
  const ahead = new THREE.Vector3(-0.3074, -0.9156, 0.2591).normalize(),
    back = new THREE.Vector3(0.9495, -0.3131, 0.0202),
    up = ahead.clone().cross(back).normalize(),
    mesh = new THREE.Mesh(
      own.toNonIndexed().applyMatrix4(new THREE.Matrix4().makeBasis(ahead, up, ahead.clone().cross(up)).invert()),
      new THREE.MeshStandardMaterial({ map: look.skin, roughness: 0.75, side: THREE.DoubleSide }),
    );
  scene.add(mesh);
  box.setFromObject(mesh, true).getCenter(mid);
  mesh.position.sub(mid);
  box.getSize(size);
  await wait(500);
  taken(scene, [0.12, 0.2, 1], 0, Math.max(size.x, size.y) * 1.15);
};
/** He himself in the middle of a move. */
const him = async (
  id: Move,
  at: number,
  face: number,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
) => {
  world.set({ month: 7, now: false });
  const get = (file: string): Promise<Response> => fetch(`/models/folk/me-emotes-1.${file}`),
    about = (await (await get("json")).json()) as Sheet,
    own = new Uint16Array(await (await get("bones")).arrayBuffer()),
    n = about.bones.length,
    cells = new Uint16Array(n * 12),
    one = await figure(MINE.body, n, 1, { value: 0 }, cells),
    scene = stage(),
    { shut, up, thumb } = moves[id],
    points = (all: number[][]) => all.map((p) => new THREE.Vector3(...p));
  const none = {
      cells: new Float32Array(n * 12),
      turns: about.bones.map(() => new THREE.Quaternion()),
      hips: new THREE.Vector3(...about.rest.slice(0, 3)),
      share: 0,
      sinks: 0,
    },
    rest = mixer(about, own)(none, { id: "salute", t: 0, ends: 9 }, { aside: 0, tilt: 0, own: false }),
    stood = {
      ...rest,
      turns: rest.turns.map((_, k) =>
        new THREE.Quaternion().fromArray(
          Array.from(
            own.subarray(about.acts.finger[0] * about.wide + k * 4, about.acts.finger[0] * about.wide + k * 4 + 4),
            THREE.DataUtils.fromHalfFloat,
          ),
        ),
      ),
    };
  mixer(about, own)(stood, { id, t: at, ends: 99 }, { aside: 0, tilt: 0, own: false }).cells.forEach((v, k) => {
    cells[k] = THREE.DataUtils.toHalfFloat(v);
  });
  one.feel.uHands.value = points(about.hands);
  one.feel.uThumbs.value = points(about.thumbs);
  one.feel.uFists.value.set(...shut);
  one.feel.uUp.value.set(...up);
  one.feel.uThumb.value.set(...thumb);
  one.fresh();
  one.play([0, 1, 1, 0], 0);
  one.whole.rotation.y = face;
  scene.add(one.whole);
  await wait(400);
  taken(scene, eye, high, tall, along);
};
/** One of those he can be, from the waist up, all in the same light and frame. */
const you = async (id: string) => {
  const small = id.includes("_Child_"),
    by = small ? ages.child.size : 1;
  world.set({ month: 7, now: false, who: { ...ready(id), age: small ? "child" : "adult" } });
  const { bones, frames, acts } = (await (await fetch(`/models/folk/${MOVES}.json`)).json()) as {
      bones: number;
      frames: number;
      acts: { stand: Act };
    },
    one = await figure(MINE.body, bones, frames, { value: 0 }, MOVES, false, true),
    scene = stage();
  one.play(acts.stand, 0);
  one.whole.rotation.y = 0.32;
  scene.add(one.whole);
  await wait(500);
  taken(scene, [0, 0.03, 1], 1.45 * by, 0.86 * by);
};
/** What can be chosen for a body, side by side on one strip: every face as it is, everything else on the same person. */
const strip = async (
  kind: keyof typeof choices | "costumes" | "outfits",
  body: Body,
  w = 192,
  turned = 0,
  near = false,
  small = false,
) => {
  const by = small ? ages.child.size : 1,
    { high, tall, turn, wide } = {
      faces: { high: 0, tall: 0.34, turn: 0.3, wide: 1 },
      hairs: { high: -0.06, tall: 0.5, turn: 1.05, wide: 1 },
      tops: { high: 1.2, tall: 0.8, turn: 0.3, wide: 0.86 },
      trousers: { high: 0.5, tall: 1.16, turn: 0.3, wide: 0.86 },
      outfits: { high: 1.06, tall: 2.26, turn: 0.3, wide: 0.86 },
      costumes: near
        ? { high: 1.56, tall: 0.62, turn: 0.3, wide: 0.86 }
        : { high: 1.06, tall: 2.26, turn: 0.3, wide: 0.86 },
    }[kind];
  const all: readonly string[] =
      kind === "costumes"
        ? ["none", ...COSTUMES]
        : kind === "outfits"
          ? OUTFITS
          : small
            ? facesAt("child", body)
            : choices[kind][body],
    h = Math.round(w / wide),
    { bones, frames, acts } = (await (await fetch(`/models/folk/${MOVES}.json`)).json()) as {
      bones: number;
      frames: number;
      acts: { stand: Act };
    },
    first = small ? { ...ready(facesAt("child", body)[0]), age: "child" as const } : ready(choices.faces[body][0]);
  world.set({ month: 7, now: false, style: "today", who: first });
  const one = await figure(MINE.body, bones, frames, { value: 0 }, MOVES, false, true, true),
    scene = stage(),
    skin = one.whole.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
    head = new THREE.Vector3();
  one.whole.rotation.y = turn + turned;
  scene.add(one.whole);
  const cloak = caped(scene, one);
  renderer.setSize(w * all.length, h);
  renderer.setScissorTest(true);
  for (const [k, id] of all.entries()) {
    const who =
      kind === "outfits"
        ? outfitted(first, id as Outfit)
        : kind === "faces"
          ? settled({ ...ready(id), age: first.age })
          : {
              ...first,
              [{ hairs: "hair", tops: "top", trousers: "trousers", costumes: "costume" }[kind]]: id,
              ...(kind === "tops" && { trousers: id }),
            };
    world.set({ who });
    const look = await lookOf(who),
      shape = look.costume?.model ? await look.in(look.costume.model) : look.summer;
    while (skin.geometry !== shape || skin.material.map !== look.map) {
      one.play(acts.stand, 0);
      await wait(16);
    }
    one.play(acts.stand, 0);
    await wait(kind === "costumes" || kind === "outfits" ? 500 : 200);
    one.play(acts.stand, 0);
    if (one.caped()) cloak.step(0.016, { x: 0, y: 0 });
    else cloak.gone();
    const middle =
      kind === "faces" || kind === "hairs"
        ? head.copy(one.skull).applyMatrix4(one.joint(HEAD, new THREE.Matrix4())).y + high
        : high * by;
    renderer.setViewport(k * w, 0, w, h);
    renderer.setScissor(k * w, 0, w, h);
    taken(scene, [0, 0.03, 1], middle, kind === "faces" ? tall : tall * by, 0, wide);
  }
  renderer.setScissorTest(false);
};
/** The sheet that the maker paints for these choices, for people of the crowd: see src/you/bake-attire.mjs. */
const sheet = async (who: Partial<Recipe>): Promise<void> => {
  const { map } = await lookOf(settled({ ...ready(who.face ?? choices.faces.woman[0]), ...who })),
    { width, height } = map.image as { width: number; height: number };
  await wait(300);
  renderer.setSize(width, height);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: map } },
      vertexShader:
        "varying vec2 vAt; void main() { vAt = vec2(uv.x, 1.0 - uv.y); gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader:
        "uniform sampler2D map; varying vec2 vAt; void main() { gl_FragColor = texture2D(map, vAt); gl_FragColor.rgb *= gl_FragColor.a;\n#include <colorspace_fragment>\n}",
      toneMapped: false,
      depthTest: false,
    }),
  );
  renderer.render(new THREE.Scene().add(quad), new THREE.Camera());
};
/** Everything on one sheet, to choose from. */
const rack = async (names: string[]) => {
  const across = 8,
    rows = Math.ceil(names.length / across),
    w = 1600 / across,
    h = 1200 / rows,
    told: string[] = [];
  renderer.setSize(1600, 1200);
  renderer.setClearColor(0xe8eaec, 1);
  for (const [k, name] of names.entries()) {
    const scene = stage(),
      { scene: model } = await new GLTFLoader().loadAsync(`/rawguns/${name}.glb`),
      box = new THREE.Box3().setFromObject(model),
      size = box.getSize(new THREE.Vector3()),
      mid = box.getCenter(new THREE.Vector3()),
      long = Math.max(size.x, size.z),
      camera = new THREE.OrthographicCamera(
        -long * 0.55,
        long * 0.55,
        (long * 0.55 * h) / w,
        (-long * 0.55 * h) / w,
        0.01,
        long * 20,
      );
    scene.add(model);
    camera.position
      .copy(mid)
      .add(size.x > size.z ? new THREE.Vector3(0, 0, long * 5) : new THREE.Vector3(long * 5, 0, 0));
    camera.lookAt(mid);
    renderer.setViewport((k % across) * w, 1200 - (Math.floor(k / across) + 1) * h, w, h);
    renderer.setScissor((k % across) * w, 1200 - (Math.floor(k / across) + 1) * h, w, h);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
    told.push(
      `${k} ${name} ${size
        .toArray()
        .map((v) => v.toFixed(2))
        .join("x")}`,
    );
  }
  return told.join("\n");
};
/** A wild animal in one of its stances. */
const beast = async (
  kind: Beast,
  stance: Stance,
  face: number,
  eye: [number, number, number],
  high: number,
  tall: number,
  along = 0,
): Promise<void> => {
  const scene = stage(),
    all = await fauna(scene),
    camera = new THREE.PerspectiveCamera(),
    { turns, pitch } = poseOf(kind, stance);
  camera.position.set(0, 1, 4);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  all.from(camera);
  all.put({
    kind,
    x: 0,
    y: 0,
    z: 0,
    face,
    size: 1,
    tint: 0.5,
    phase: 0,
    stride: 0,
    flap: 0,
    beat: 0,
    roll: 0,
    turns,
    pitch,
    yaw: 0,
    sit: 0,
    open: 0,
    aloft: false,
  });
  all.show();
  taken(scene, eye, high, tall, along);
};
/** Whose clothes and machines the next pictures show. */
const era = (style: ReturnType<typeof world.get>["style"]): void => {
  world.set({ style });
};
Object.assign(window, {
  shoot: { era, beast, own, ride, flyer, body, thing, blade, made, hand, rack, him, you, strip, sheet },
});
document.body.dataset.ready = "";
