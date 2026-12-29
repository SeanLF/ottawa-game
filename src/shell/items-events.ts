import * as THREE from "three";
import shapes from "../../public/trees/shapes.json" with { type: "json" };
import laid from "../events/laid.json" with { type: "json" };
import { load } from "./items-buildings.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

const PIECES: string[] = [
  ...new Set(Object.values(laid).flatMap((plan) => plan.pieces.map(([model]) => String(model)))),
].sort();
const sizeOf = (name: string): { radius: number; height: number } => {
  if (/^(lights|bunting)/.test(name)) return { radius: Number(name.split("_").at(-1)) / 2, height: 7 };
  if (name === "snow_slides") return { radius: 16, height: 6 };
  if (name === "tug_rope") return { radius: 9, height: 2 };
  if (name === "lit_tree") return { radius: 3, height: 9 };
  if (name === "lit_gate") return { radius: 3, height: 4 };
  if (name === "lit_star") return { radius: 2, height: 3.4 };
  if (name === "lit_balls") return { radius: 2.4, height: 2.4 };
  if (name.startsWith("carved_")) return { radius: 2.4, height: 2.6 };
  if (name.startsWith("ribs_")) return { radius: 6, height: 5 };
  if (name.startsWith("stage_")) return { radius: 4, height: 3 };
  if (name.startsWith("tulips_")) return { radius: 3, height: 1 };
  return { radius: 2.4, height: 3 };
};
interface Extra {
  name: string;
  label: string;
  radius: number;
  height: number;
}
const EXTRAS: Extra[] = [
  { name: "hut", label: "warm hut", radius: 2.6, height: 3.6 },
  { name: "bench", label: "canal bench", radius: 1.4, height: 1 },
  { name: "fire", label: "canal fire", radius: 2.4, height: 1 },
  { name: "boards", label: "rink boards", radius: 14, height: 1.4 },
  { name: "xmas_tree", label: "Christmas tree", radius: 2.4, height: 6.7 },
];
const xmas = async (): Promise<THREE.Object3D> => {
  const [{ resolve }, { treeOf }] = await Promise.all([import("../design/things.ts"), import("../green/grove.ts")]),
    flat = resolve("event:xmas_tree"),
    fir = flat.find((one) => one.leaf === "event:xmas_fir"),
    lights = flat.find((one) => one.leaf === "event:xmas_lights"),
    star = flat.find((one) => one.leaf === "event:xmas_star"),
    group = new THREE.Group();
  if (!fir || !lights || !star) throw new Error("no Christmas tree parts");
  const high = fir.matrix[5],
    wide = high * shapes.spruce.wide;
  group.add(await treeOf("spruce", high, wide));
  const count = 160,
    points = Array.from({ length: count }, (_, k) => {
      const u = k / (count - 1),
        a = u * Math.PI * 16,
        r = wide * (1 - u) * 0.92 + 0.08;
      return new THREE.Vector3(Math.cos(a) * r, 0.8 + u * (high - 1.4), Math.sin(a) * r);
    }),
    cord = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 320, 0.012, 4),
      new THREE.MeshStandardMaterial({ color: 0x2a2418, roughness: 0.8 }),
    ),
    bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.05, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: 0xffb347,
        emissiveIntensity: 2.4,
        roughness: 0.3,
      }),
      count,
    ),
    place = new THREE.Matrix4();
  points.forEach((p, k) => bulbs.setMatrixAt(k, place.makeTranslation(p.x, p.y, p.z)));
  bulbs.instanceMatrix.needsUpdate = true;
  if (lights.matrix.length < 16) throw new Error("no lights matrix");
  group.add(cord, bulbs);
  const outer = 0.42,
    inner = 0.19,
    shape = new THREE.Shape();
  for (let k = 0; k < 10; k += 1) {
    const a = (k * Math.PI) / 5 + Math.PI / 2,
      r = k % 2 ? inner : outer;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const starMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({
      color: 0xffe27a,
      emissive: 0xffcc33,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    }),
  );
  starMesh.position.set(star.matrix[12], star.matrix[13], star.matrix[14]);
  group.add(starMesh);
  return group;
};
const stop = (k: number) => ({ line: 0, k, x: 0, y: 0, ux: 1, uy: 0, left: 12, right: 12, level: 0 });
const extraOf = async (name: string): Promise<THREE.Object3D> => {
  if (name === "xmas_tree") return xmas();
  if (name === "boards") {
    const [{ build }, { loopOf }] = await Promise.all([import("../rinks/build.ts"), import("../rinks/turn.ts")]),
      ring: [number, number][] = [
        [-12, -6],
        [12, -6],
        [12, 6],
        [-12, 6],
      ],
      loop = loopOf(ring),
      made = build(
        { name: "Rink", kind: "board", change: "none", light: false, world: "both", spread: 1, ring },
        loop,
        () => 0,
      );
    if (!made) throw new Error("no rink boards");
    return made.group;
  }
  const [{ heap }, { built }, ice] = await Promise.all([
      import("../water/sweep.ts"),
      import("../water/stone.ts"),
      import("../water/ice.ts"),
    ]),
    h = heap();
  if (name === "hut") ice.cabins(h, [stop(9)], false);
  else if (name === "bench") ice.bench(h, ice.facing(stop(0), 1, 6.4).put);
  else ice.onIce(h, [stop(10)]);
  return built(h);
};
const rope = (): THREE.Object3D => {
  const curve = new THREE.CatmullRomCurve3([
      ...Array.from({ length: 21 }, (_, k) => {
        const x = -8.8 + (17.6 * k) / 20;
        return new THREE.Vector3(x, 0.9 - 0.35 * Math.max(0, Math.abs(x) - 7) ** 2, 0);
      }),
    ]),
    mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 80, 0.03, 6),
      new THREE.MeshStandardMaterial({ color: 0x8c6b40, roughness: 0.9 }),
    );
  mesh.name = "tug rope";
  return mesh;
};
const makeOf = async (name: string): Promise<THREE.Object3D> => {
  const extra = EXTRAS.find((one) => one.name === name);
  if (extra) return extraOf(name);
  if (name === "tug_rope") return rope();
  if (name === "snow_slides") {
    const [{ hillAt }, look] = await Promise.all([
        import("../events/slides/hill.ts"),
        import("../events/slides/look.ts"),
      ]),
      hill = hillAt({ x: 0, y: 0, turn: 0 }, () => 0);
    if (!hill) throw new Error("no snow slides");
    const group = new THREE.Group(),
      white = new THREE.Mesh(look.snow(hill), look.snowy()),
      wood = new THREE.Mesh(look.timber(hill), look.wooden());
    group.add(white, wood);
    return group;
  }
  if (name.startsWith("carved_")) {
    const carved = name.slice("carved_".length),
      scene = await load("ice/carved-1"),
      found = scene.getObjectByName(`${carved}-near`) ?? scene.getObjectByName(`${carved}-far`);
    if (!(found instanceof THREE.Mesh)) throw new Error(`no carving ${carved}`);
    scene.updateMatrixWorld(true);
    const geometry = found.geometry.clone().applyMatrix4(found.matrixWorld),
      mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color: 0xbfe2f2,
          roughness: 0.15,
          metalness: 0,
          transparent: true,
          opacity: 0.82,
        }),
      );
    return mesh;
  }
  const object = (await load(`kit/placed-${name}-close`)).clone(true);
  if (name.startsWith("lights_")) {
    const [{ stringBulbs }, { skin }] = await Promise.all([import("../placed/events.ts"), import("../placed/skin.ts")]);
    const material = skin("both");
    object.traverse((one) => {
      if (one instanceof THREE.Mesh) one.material = material;
    });
    object.userData.foot = 0;
    object.userData.emitters = stringBulbs(Number(name.split("_").at(-1)), "close").map((at) => ({ at }));
  }
  return object;
};

export const eventSource: Source = {
  name: "event",
  list: async () => [
    ...PIECES.map((name): Exhibit => {
      const { radius, height } = sizeOf(name);
      return {
        id: `event:${name}`,
        name: name.replaceAll("_", " "),
        kind: name,
        group: "Seasons and events",
        source: "event",
        radius,
        height,
      };
    }),
    ...EXTRAS.map(
      ({ name, label, radius, height }): Exhibit => ({
        id: `event:${name}`,
        name: label,
        kind: name,
        group: "Seasons and events",
        source: "event",
        radius,
        height,
      }),
    ),
  ],
  make: async (id) => {
    const name = id.slice("event:".length);
    if (!PIECES.includes(name) && !EXTRAS.some((one) => one.name === name)) throw new Error(`no event piece ${id}`);
    return makeOf(name);
  },
};
