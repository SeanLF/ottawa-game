import { holder } from "../core/holder.ts";
import type { GunId } from "../games/zombies/guns.ts";
import { PMREMGenerator, WebGLRenderer } from "three";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { attribute, float, uniform } from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { surfaced } from "../gpu/surfaces.ts";
import { frameOf, standIn } from "../gpu/standin.ts";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { drain, lifts, me, uni } from "../core/core";
import { company } from "./bodies";
import { folk as walkers } from "./folk";
import { type Act, figure } from "../player/figure";
import { coach, type Section } from "../transit/coach";
import kinds from "../transit/kinds.json";
import rules from "../transit/rules.json";
import { type Cyclist, riders } from "../traffic/riders";
import { garage, packed, type Vehicle } from "../traffic/wheels";
import { world } from "../core/world";
import { type DogAct, dogs } from "./dogs";
import { COLOURS } from "./habits";
import { start } from "./motion";

const legacy = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  nodes = new THREE.WebGPURenderer({ antialias: true }),
  looks = new WeakMap<Surface, THREE.NodeMaterial>(),
  noise = new THREE.DataTexture();
let renderer: WebGLRenderer | THREE.WebGPURenderer = legacy;
nodes.setRenderObjectFunction((object, scene, camera, geometry, material, ...rest) => {
  let node: THREE.Material = material;
  if (material instanceof Surface) {
    const saved = looks.get(material) ?? surfaced({ noise, land: null, night: now.night }, material).made;
    looks.set(material, saved);
    node = saved;
  }
  nodes.renderObject(object, scene, camera, geometry, node, ...rest);
});
const render = (scene: THREE.Scene, camera: THREE.Camera) => {
  now.time.value = uni.uT.value;
  now.night.value = uni.uNight.value;
  now.snow.value = uni.uSeason.value.x;
  renderer.render(scene, camera);
};
for (const view of [legacy, nodes]) {
  view.setSize(innerWidth, innerHeight);
  view.toneMapping = THREE.NeutralToneMapping;
  document.body.append(view.domElement);
}
nodes.domElement.hidden = true;
lifts(legacy);
setInterval(() => {
  drain(24, 1e9);
}, 16);
const air = new PMREMGenerator(legacy).fromScene(new RoomEnvironment(), 0.04).texture,
  loader = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));
let sky: THREE.Texture | undefined;
const lightNodes = async () => {
  await nodes.init();
  sky ??= new THREE.PMREMGenerator(nodes).fromScene(new RoomEnvironment(), 0.04).texture;
};
const calls = () => (renderer === nodes ? frameOf(nodes.info).calls : legacy.info.render.calls);
const stage = (live = false) => {
  renderer = live ? nodes : legacy;
  nodes.domElement.hidden = !live;
  legacy.domElement.hidden = live;
  lifts(live ? standIn(nodes) : legacy);
  const scene = new THREE.Scene(),
    lamp = new THREE.DirectionalLight(0xffeed8, 1.8);
  scene.background = new THREE.Color(0xcfd3d6);
  renderer.setScissorTest(false);
  renderer.clear();
  scene.environment = live ? (sky ?? null) : air;
  scene.environmentIntensity = 0.7;
  lamp.position.set(3, 8, 5);
  scene.add(lamp);
  return scene;
};
interface Shot {
  model: THREE.Object3D;
  turn: number;
  tilt?: number;
}
const sheet = (shots: Shot[], across: number, live = false) => {
  const scene = stage(live),
    rows = Math.ceil(shots.length / across),
    w = innerWidth / across,
    h = innerHeight / rows,
    told: string[] = [];
  renderer.setScissorTest(true);
  shots.forEach(({ model, turn, tilt = 0.2 }, k) => {
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model, true),
      size = box.getSize(new THREE.Vector3()),
      mid = box.getCenter(new THREE.Vector3()),
      wide = Math.abs(Math.cos(turn)) * size.x + Math.abs(Math.sin(turn)) * size.z,
      camera = new THREE.PerspectiveCamera(24, w / h, 0.05, 200),
      far = (Math.max(size.y, wide / (w / h)) * 0.56) / Math.tan(Math.PI / 15) + size.length() * 0.35;
    camera.position.set(mid.x + Math.sin(turn) * far, mid.y + far * tilt, mid.z + Math.cos(turn) * far);
    camera.lookAt(mid);
    const at = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    render(scene, camera);
    scene.remove(model);
    told.push(`${k} ${box.min.toArray().map((v) => v.toFixed(2))} .. ${box.max.toArray().map((v) => v.toFixed(2))}`);
  });
  return told;
};
const raw = async (urls: string[], turns: number[], across: number) => {
  const models = await Promise.all(urls.map((u) => loader.loadAsync(u)));
  return sheet(
    models.flatMap(({ scene }) => turns.map((turn) => ({ model: scene, turn }))),
    across,
  );
};
const painted = async (ids: string[], paints: string[], turns: [turn: number, tilt: number][], across: number) => {
  const models = await Promise.all(
    ids.map((id) => loader.loadAsync(`${id.startsWith("/") ? id : `/models/rides/${id}`}.glb?${Math.random()}`)),
  );
  await lightNodes();
  return sheet(
    models.flatMap(({ scene }, k) => {
      const paint = uniform(new THREE.Color(paints[k % paints.length])) as unknown as Node<"vec3">;
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.material = new Surface("painted", () => {
          const ink = attribute<"vec4">("color", "vec4"),
            tinted = ink.a.sub(0.5).abs().lessThan(0.1),
            rough = ink.a
              .sub(0.25)
              .abs()
              .lessThan(0.1)
              .select(
                float(0.06),
                ink.a.sub(0.5).abs().lessThan(0.1).select(float(0.3), float(0.7)),
              ) as unknown as Node<"float">;
          return {
            look: "plastic",
            pixel: tinted.select(ink.rgb.mul(paint), ink.rgb) as unknown as Node<"vec3">,
            rough,
            metal: float(0.05),
          };
        });
      });
      return turns.map(([turn, tilt]) => ({ model: scene, turn, tilt }));
    }),
    across,
    true,
  );
};
const riding = async (
  cast: [
    bike: string,
    paint: string,
    who: number,
    crank: number,
    down: number,
    helmet: string,
    shell: string,
    v?: number,
    bend?: number,
    kid?: number,
  ][],
  turns: [turn: number, tilt: number, high?: number, fov?: number][],
  across: number,
  lift = 0,
  month = 7,
) => {
  await lightNodes();
  world.set({ month, now: false });
  const scene = stage(true),
    crowd = await riders(scene),
    list = (
      await Promise.all(
        ["index", "bikes", "helmets"].map((name) =>
          fetch(`/models/rides/${name}.json?${Math.random()}`).then((r) => r.json() as Promise<Vehicle[]>),
        ),
      )
    ).flat(),
    yard = await garage(scene, loader, list, 80, false),
    place = new THREE.Matrix4();
  while (scene.children.filter((o) => o instanceof THREE.InstancedMesh).length < 72)
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  me.lift = lift;
  uni.uT.value += 1;
  crowd.begin();
  cast.forEach(([bike, paint, who, crank, down, helmet, shell, v = 0, bend = 0, kid = -1], k) => {
    const slot = yard.slots.pop() ?? 0,
      r: Cyclist = {
        x: k * 6,
        y: 0,
        kind: list.findIndex((q) => q.id === bike),
        v,
        paint: new THREE.Color(paint),
        draw: slot,
        look: 0,
        move: { ...start(0, 0), crank, down, bend },
        yard,
        rider: {
          who,
          own: k,
          slot: helmet ? (yard.slots.pop() ?? -1) : -1,
          shape: list.findIndex((q) => q.id === `helmet-${helmet}`),
          shell: packed(new THREE.Color(shell || "#fff")),
          child:
            kid < 0
              ? undefined
              : {
                  who: 20 + kid,
                  own: 5 + kid,
                  size: 0.68,
                  slot: yard.slots.pop() ?? -1,
                  shell: packed(new THREE.Color("#e4693b")),
                },
        },
      };
    me.x = r.x;
    me.y = 0;
    crowd.tip(r, place.makeTranslation(r.x, 0, 0));
    yard.cars.setGeometryIdAt(slot, yard.shapeAt[r.kind * 2 + (lift > 30 ? 1 : 0)]).setMatrixAt(slot, place);
    yard.cars.setColorAt(
      slot,
      new THREE.Vector4(packed(r.paint), 0.3, Math.atan(bend), crowd.wind(r)) as unknown as THREE.Color,
    );
    yard.cars.setVisibleAt(slot, true);
    crowd.show(r, place);
  });
  const shots = cast.flatMap((_, k) => turns.map((t) => [k, ...t] as const)),
    rows = Math.ceil(shots.length / across),
    w = innerWidth / across,
    h = innerHeight / rows;
  renderer.setScissorTest(true);
  shots.forEach(([k, turn, tilt, high = 0.95, fov = 24], q) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 6),
      far = 4.9,
      at = [(q % across) * w, innerHeight - (Math.floor(q / across) + 1) * h, w, h] as const;
    camera.position.set(
      k * 6 + Math.sin(turn) * far * Math.cos(tilt),
      high + Math.sin(tilt) * far,
      Math.cos(turn) * far * Math.cos(tilt),
    );
    camera.lookAt(k * 6, high, 0.05);
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    render(scene, camera);
  });
  return [`${calls()} calls`];
};
const folk = async (
  who: number[],
  turns: [turn: number, tilt: number, high?: number, fov?: number][],
  across: number,
  act = "stand",
  at = 0,
  month = 7,
  by = 0,
  look = 0,
  beside?: [kind: number, act: string, left: number, size: number] | null,
  lesson = "",
  ill = 0,
) => {
  world.set({ month, now: false });
  await lightNodes();
  const scene = stage(true),
    { all: list, begin, put, learn, there } = await company(scene);
  while (!list.every((_, k) => there(k)))
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  if (lesson) await learn(lesson);
  Object.assign(me, { lift: 0, y: 0 });
  uni.uT.value += 1;
  begin();
  who.forEach((k, q) => {
    me.x = q * 6;
    const [first, count] = list[k].acts[act];
    put(k, q * 6, 0, 0, -Math.PI / 2, 1, [first, count, 0, at + q * by], q, look, ill);
    if (beside) {
      const [kid, does, left, size] = beside,
        [from, long] = list[kid].acts[does];
      put(kid, q * 6 + left, 0, 0, -Math.PI / 2, size, [from, long, 0, 0], q, look);
    }
  });
  const shots = who.flatMap((_, q) => turns.map((t) => [q, ...t] as const)),
    rows = Math.ceil(shots.length / across),
    w = innerWidth / across,
    h = innerHeight / rows;
  renderer.setScissorTest(true);
  shots.forEach(([q, turn, tilt, high = 0.93, fov = 24], k) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 6.5),
      far = 4.9,
      spot = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    camera.position.set(
      q * 6 + Math.sin(turn) * far * Math.cos(tilt),
      high + Math.sin(tilt) * far,
      Math.cos(turn) * far * Math.cos(tilt),
    );
    camera.lookAt(q * 6, high, 0);
    renderer.setViewport(...spot);
    renderer.setScissor(...spot);
    render(scene, camera);
  });
  return who.map((k) => `${k} ${list[k].id}`);
};
const bus = async (
  name: "bus" | "bendy",
  views: [eye: [number, number, number], to: [number, number, number], fov: number][],
  across: number,
  load = 0.6,
  month = 7,
  night = 0,
  seed = 0.37,
) => {
  world.set({ month, now: false });
  await lightNodes();
  const scene = stage(true),
    kind = kinds[name],
    sections = await fetch("/models/rides/transit.json").then((r) => r.json() as Promise<Section[]>),
    place = new THREE.Matrix4(),
    dots = holder(0, 0, 0, 255);
  dots.needsUpdate = true;
  const parts = await Promise.all(
    kind.sections.map((id, k) =>
      coach(
        scene,
        sections.find((s) => s.id === id) as Section,
        { map: dots, cells: new THREE.Vector2(1, 1) } as unknown as Parameters<typeof coach>[2],
        [kind.front + kind.pivots[k][0], kind.long],
        12,
      ),
    ),
  );
  while (!scene.children.some((o) => o instanceof THREE.BatchedMesh))
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  uni.uNight.value = night;
  const rows = Math.ceil(views.length / across),
    w = innerWidth / across,
    h = innerHeight / rows,
    told: string[] = [];
  renderer.setScissorTest(true);
  views.forEach(([eye, to, fov], k) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 400),
      at = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const,
      far = Math.hypot(...eye);
    Object.assign(me, { x: eye[0], y: -eye[2], look: Math.atan2(-(to[2] - eye[2]), to[0] - eye[0]), lift: 0 });
    for (const p of parts) p.begin();
    parts.forEach((p, q) => {
      p.put(
        place.makeTranslation(0, 0, -kind.pivots[q][0]),
        { roll: 0, steer: 0, door: 0, bend: 0, brake: 0, sign: 0, turn: 0, seen: 1, seed, load, ahead: [0, 0, 1] },
        far > 40 ? far : Math.min(far, 12),
      );
    });
    for (const p of parts) p.end();
    camera.position.set(...eye);
    camera.lookAt(...to);
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    render(scene, camera);
    told.push(`${calls()} calls ${renderer.info.render.triangles} tris`);
  });
  uni.uNight.value = 0;
  return told;
};
const fleet = async (load = 0.6, month = 1, away = rules.folk) => {
  rules.folk = away;
  world.set({ month, now: false });
  const scene = stage(),
    kind = kinds.bus,
    sections = await fetch("/models/rides/transit.json").then((r) => r.json() as Promise<Section[]>),
    place = new THREE.Matrix4(),
    dots = holder(0, 0, 0, 255),
    own = await coach(
      scene,
      sections[0],
      { map: dots, cells: new THREE.Vector2(1, 1) } as unknown as Parameters<typeof coach>[2],
      [kind.front, kind.long],
      12,
    ),
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 400),
    gl = legacy.getContext(),
    px = new Uint8Array(4);
  while (!scene.children.some((o) => o instanceof THREE.BatchedMesh))
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  Object.assign(me, { x: 0, y: 0, look: Math.PI / 2, lift: 0 });
  camera.position.set(0, 1.65, 0);
  camera.lookAt(0, 1.65, -20);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  const mid = (l: number[]) => +l.toSorted((a, b) => a - b)[l.length >> 1].toFixed(3),
    frame = (real: boolean) => {
      const t = performance.now();
      own.begin();
      for (let k = 0; k < 10; k += 1) {
        const z = -6 - Math.floor(k / 2) * 11.5;
        own.put(
          place.makeTranslation(k % 2 ? 3.4 : -3.4, 0, z),
          {
            roll: 0,
            steer: 0,
            door: 0,
            bend: 0,
            brake: 0,
            sign: 0,
            turn: 0,
            seen: real ? 1 : 0.985,
            seed: k / 11,
            ahead: [0, 0, 1],
            load,
          },
          -z,
        );
      }
      own.end();
      const script = performance.now() - t;
      renderer.info.reset();
      render(scene, camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [script, performance.now() - t - script, calls(), renderer.info.render.triangles];
    },
    runs = { real: [] as number[][], painted: [] as number[][] };
  for (let k = 0; k < 90; k += 1) {
    runs.painted.push(frame(false));
    runs.real.push(frame(true));
  }
  return Object.entries(runs).map(([name, all]) => {
    const late = all.slice(30);
    return `${name} script ${mid(late.map((r) => r[0]))} ms, draw ${mid(late.map((r) => r[1]))} ms, ${late[0][2]} calls, ${late[0][3]} tris`;
  });
};
const crowd = async (
  hour: number,
  month: number,
  rain: number,
  seconds: number,
  wanted: (string | [eye: [number, number, number], to: [number, number, number], fov: number])[],
  across: number,
  wide = 24,
  ride?: [from: number, x: number, y: number, vx: number, vy: number],
) => {
  let past = -1;
  world.set({ month, hour, now: false });
  Object.assign(me, { x: 0, y: -wide / 2, look: Math.PI / 2, lift: 4, dream: false });
  await lightNodes();
  const scene = stage(true),
    rows = [-1.5, 1.5].flatMap((q) =>
      [-6, 0, 6].map((d, k) => [
        0,
        100 + k * 2 + (q > 0 ? 10 : 0),
        101 + k * 2 + (q > 0 ? 10 : 0),
        90,
        -wide * 1.4,
        q + d,
        wide * 1.4,
        q + d,
      ]),
    ),
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xa8adb0, roughness: 0.95 }),
    ),
    { all: list, there } = await company(scene),
    town = await walkers(
      scene,
      {
        height: () => 0,
        deck: () => null,
        solid: () => false,
        rush: () =>
          ride && past >= 0
            ? { x: ride[1] + ride[3] * past, y: ride[2] + ride[4] * past, vx: ride[3], vy: ride[4], dread: 1 }
            : null,
      },
      rows,
      1,
      () => ({ hour, chill: month > 11 || month < 4 ? 1 : 0, rain }),
    );
  floor.receiveShadow = true;
  scene.add(floor);
  while (!list.every((_, k) => there(k)))
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  uni.uT.value += 1;
  const tally: Record<string, number> = {};
  const first = typeof wanted[0] === "string" ? wanted[0].split(":")[0] : "";
  let held = 0;
  for (let t = 0; t < seconds && held < 15; t += 0.05) {
    uni.uT.value += 0.05;
    past = ride && t > ride[0] ? (t - ride[0]) % 6 : -1;
    town.step(0.05);
    held = past >= 0 && town.people.some((p) => town.parts.get(p)?.plays === first) ? held + 1 : 0;
    if (past >= 0)
      for (const p of town.people) {
        const plays = town.parts.get(p)?.plays ?? "";
        if (/startle|fist|shield/.test(plays)) tally[plays] = (tally[plays] ?? 0) + 1;
      }
  }
  const seen = new Set<unknown>(),
    views = wanted.flatMap((v): [eye: [number, number, number], to: [number, number, number], fov: number][] => {
      if (typeof v !== "string") return [v];
      const [act, turn = "35", far = "3.4"] = v.split(":"),
        p = town.people.find((q) => !seen.has(q) && town.parts.get(q)?.plays === act),
        a = (p?.face ?? 0) + (Number(turn) * Math.PI) / 180;
      seen.add(p);
      return p
        ? [[[p.x + Math.cos(a) * Number(far), 1.5, -(p.y + Math.sin(a) * Number(far))], [p.x, 1, -p.y], 40]]
        : [];
    }),
    lines = Math.ceil(views.length / across),
    w = innerWidth / across,
    h = innerHeight / lines;
  renderer.setScissorTest(true);
  views.forEach(([eye, to, fov], k) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 90),
      at = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    Object.assign(me, { x: eye[0], y: -eye[2], look: Math.atan2(-(to[2] - eye[2]), to[0] - eye[0]), lift: 0 });
    uni.uT.value += 0.001;
    town.step(0.001);
    camera.position.set(...eye);
    camera.lookAt(...to);
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    render(scene, camera);
  });
  const count: Record<string, number> = {};
  for (const p of town.people) {
    const id = town.parts.get(p)?.shown ?? "?";
    count[id] = (count[id] ?? 0) + 1;
  }
  return [
    JSON.stringify(tally),
    JSON.stringify(count),
    `${town.people.length} people, ${calls()} calls, ${renderer.info.render.triangles} tris`,
  ];
};
const mine = async (
  cast: [month: number, act: string, at: number][],
  turns: [turn: number, high: number, far: number][],
  across: number,
) => {
  await lightNodes();
  const { id, bones, frames, acts, board } = await fetch("/models/folk/me.json").then(
      (r) =>
        r.json() as Promise<{
          id: string;
          bones: number;
          frames: number;
          acts: Record<string, Act>;
          board: { first: number };
        }>,
    ),
    told: string[] = [],
    shots = cast.flatMap((c) => turns.map((t) => [...c, ...t] as const)),
    w = innerWidth / across,
    h = innerHeight / Math.ceil(shots.length / across),
    scene = stage(true),
    body = await figure(id, bones, frames, { value: 0 });
  scene.add(body.whole);
  renderer.setScissorTest(true);
  for (const [k, [month, act, at, turn, high, far]] of shots.entries()) {
    world.set({ month, now: false });
    for (let t = 0; t < 12; t += 1) {
      body.play(acts[act] ?? [board.first + 10, 1, 1, 0], at);
      await new Promise((r) => {
        setTimeout(r, 100);
      });
    }
    const camera = new THREE.PerspectiveCamera(28, w / h, 0.05, 40),
      box = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    camera.position.set(Math.sin(turn) * far, high + 0.2, Math.cos(turn) * far);
    camera.lookAt(0, high, 0);
    renderer.setViewport(...box);
    renderer.setScissor(...box);
    render(scene, camera);
    told.push(`${month} ${act} ${renderer.info.render.triangles} tris`);
  }
  return told;
};
const plague = async (seconds: number, every: number, busy = 90, player = true, more: Record<string, number> = {}) => {
  world.set({ month: 7, hour: 13, now: false });
  Object.assign(me, { x: 0, y: 0, look: Math.PI / 2, lift: 0, dream: false });
  await lightNodes();
  const scene = stage(true),
    CELL = 60,
    at = [-3, -2, -1, 0, 1, 2, 3],
    node = (i: number, j: number) => (i + 3) * 7 + j + 3,
    rows = at.flatMap((i) =>
      at.flatMap((j) => [
        ...(i < 3 ? [[1, node(i, j), node(i + 1, j), busy, i * CELL, j * CELL, (i + 1) * CELL, j * CELL]] : []),
        ...(j < 3 ? [[1, node(i, j), node(i, j + 1), busy, i * CELL, j * CELL, i * CELL, (j + 1) * CELL]] : []),
      ]),
    ),
    part = (q: number) => ((q % CELL) + CELL) % CELL,
    solid = (x: number, y: number) => [x, y].every((q) => part(q) > 7 && part(q) < CELL - 7);
  uni.uT.value += 1;
  const begun = uni.uT.value,
    town = await walkers(scene, { height: () => 0, deck: () => null, solid }, rows, 1, () => ({
      hour: 13,
      chill: 0,
      rain: 0,
    })),
    { start } = await import("../games/zombies"),
    { register } = await import("../games/register"),
    row = register.zombies;
  const round = await start(
      {
        walks: () => rows,
        roads: () => [],
        water: () => false,
        highway: () => false,
        crowd: () => town,
        built: () => true,
        player: () => ({
          x: me.x + (player ? 0 : 1e4 * Number(uni.uT.value > begun + 1)),
          y: me.y,
          still: true,
          rides: false,
        }),
        free: (x, y) => !solid(x, y),
        shops: () => [],
        view: null,
        street: () => null,
        pose: () => ({ x: me.x, y: me.y, z: 0, face: 0, speed: 0, ahead: 0, stands: true, drift: 0, ride: null }),
        turn: () => {},
        rolling: () => [],
        throws: () => false,
        rises: () => {},
        docks: () => {},
        brings: () => {},
        open: () => true,
        loaded: () => true,
        machines: () => [],
        stands: () => [],
        ground: () => 0,
        posts: () => [],
        board: () => {},
      },
      { ...row, numbers: { ...row.numbers, ...more } },
    ),
    told: string[] = [],
    ever = new Set<unknown>(),
    minutes: number[] = [];
  let took = 0,
    steps = 0,
    inside = 0,
    kids = 0;
  for (let t = 0; t < seconds; t += 0.05) {
    uni.uT.value += 0.05;
    const t0 = performance.now();
    town.step(0.05);
    took += performance.now() - t0;
    steps += 1;
    const count: Record<string, number> = {};
    for (const p of town.people) {
      const order = town.parts.get(p)?.told,
        act = order?.act ?? "calm";
      count[act] = (count[act] ?? 0) + 1;
      if (order?.ill) {
        ever.add(p);
        if (solid(p.x, p.y)) inside += 1;
        if (town.spared(p)) kids += 1;
      }
    }
    if (Math.floor(t / 60) !== Math.floor((t + 0.05) / 60)) minutes.push(ever.size);
    if (Math.floor(t / every) !== Math.floor((t - 0.05) / every))
      told.push(`${t.toFixed(0)} s ${JSON.stringify(count)}`);
  }
  round.stop();
  if (every > seconds)
    return [`${JSON.stringify(more)} minutes ${minutes.join(" ")}, in walls ${inside}, spared ${kids}`];
  return [
    ...told,
    `ever ill ${ever.size}, steps of the ill inside walls ${inside}, ill children or parents ${kids}, ${(took / steps).toFixed(2)} ms a step`,
  ];
};
const hounds = async (acts: DogAct[], ill = 0, back = 4.2) => {
  Object.assign(me, { x: 0, y: 0, look: Math.PI / 2, lift: 0 });
  await lightNodes();
  const scene = stage(true),
    pack = await dogs(scene),
    camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.05, 200),
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.95 }),
    ),
    size = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0);
  scene.add(floor);
  pack.begin();
  pack.breeds.forEach(({ id }, k) =>
    acts.forEach((act, n) => {
      pack.put(
        k,
        new THREE.Matrix4().compose(
          new THREE.Vector3((n - (acts.length - 1) / 2) * 1.15, 0, -4.4 + k * 1.3),
          new THREE.Quaternion().setFromAxisAngle(up, 0.9 + n * 0.25),
          size,
        ),
        { act, pace: 1, phase: 0.3, ill, ...(act === "fall" ? { since: uni.uT.value - 5 } : {}) },
        new THREE.Color(COLOURS[id as keyof typeof COLOURS][n % COLOURS[id as keyof typeof COLOURS].length]),
      );
    }),
  );
  camera.position.set(0, 1.5, back - 4.4 + 0.6);
  camera.lookAt(0, 0.35, -3.6);
  camera.updateMatrixWorld();
  render(scene, camera);
  return [`${renderer.info.render.triangles} triangles, ${calls()} calls`];
};
const held = async (
  id: GunId,
  shots: [aim: number, kick: number, load: number, view: "eyes" | "beside" | "back" | "hands", row?: number][],
  across: number,
) => {
  await lightNodes();
  const scene = stage(true),
    { weapon } = await import("../games/zombies/weapon"),
    own = await weapon(scene, id),
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.95 }),
    ),
    rows = Math.ceil(shots.length / across),
    w = innerWidth / across,
    h = innerHeight / rows;
  scene.add(floor);
  renderer.setScissorTest(true);
  shots.forEach(([aim, kick, load, view, row = 60], k) => {
    const first = view === "eyes" || view === "hands",
      camera = new THREE.PerspectiveCamera(view === "hands" ? 30 : first ? 68 - 20 * aim : 34, w / h, 0.05, 200),
      at = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const,
      eye = new THREE.PerspectiveCamera(68);
    eye.position.set(0, 1.66, 0);
    eye.updateMatrixWorld();
    camera.position.fromArray(
      { eyes: [0, 1.66, 0], hands: [-0.55, 1.75, -0.95], beside: [-3.2, 1.5, 0.6], back: [-1.1, 1.9, -2.6] }[view],
    );
    if (view === "hands") camera.lookAt(0.05, 1.5, -0.42);
    else if (!first) camera.lookAt(0, 1.1, 0.2);
    camera.updateMatrixWorld();
    for (let n = 0; n < 3; n += 1) own.step(1, { on: true, aims: true, loads: load, speed: 0 });
    own.first(eye, first, { aim, kick, since: kick ? 0.04 : 9, step: 0.6, go: 0 });
    own.hold.figure.whole.visible = !first;
    own.hold.figure.play([row, 1, 1, 0], 0);
    own.hold.carry(row);
    if (kick === 1) own.flash();
    own.glow(first ? eye : camera, 0.02);
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    render(scene, camera);
    own.glow(eye, 1);
  });
  own.stow();
  return [`${calls()} calls`];
};
Object.assign(window, { looks: { raw, painted, riding, folk, bus, fleet, crowd, mine, plague, held, hounds } });
document.body.dataset.ready = "1";
