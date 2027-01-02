import * as THREE from "three";
import shapes from "../../../public/trees/shapes.json" with { type: "json" };
import laid from "../../life/events/layout-type.json" with { type: "json" };
import { hullAt, shapeRow } from "../../place/nature/plants/crown-shapes.ts";
import grown from "../../place/nature/plants/shape.json" with { type: "json" };
import { load } from "./buildings.ts";
import { carved, FESTIVAL } from "./festival.ts";
import type { Exhibit } from "./layout.ts";
import { sized } from "./sized.ts";
import { centred, type Source } from "./source.ts";

const PIECES: string[] = [
  ...new Set(Object.values(laid).flatMap((plan) => plan.pieces.map(([model]) => String(model)))),
].sort();
interface Extra {
  name: string;
  label: string;
}
const EXTRAS: Extra[] = [
  { name: "hut", label: "warm hut" },
  { name: "bench", label: "canal bench" },
  { name: "fire", label: "canal fire" },
  { name: "xmas_tree", label: "Christmas tree" },
];
const xmas = async (): Promise<THREE.Object3D> => {
  const [{ resolve }, { treeOf }] = await Promise.all([
      import("../../base/design/model-part-schema.ts"),
      import("../../place/nature/plants/tree-beds.ts"),
    ]),
    flat = resolve("event:xmas_tree"),
    fir = flat.find((one) => one.leaf === "event:xmas_fir"),
    lights = flat.find((one) => one.leaf === "event:xmas_lights"),
    star = flat.find((one) => one.leaf === "event:xmas_star"),
    group = new THREE.Group();
  if (!fir || !lights || !star) throw new Error("no Christmas tree parts");
  const high = fir.matrix[5],
    wide = high * shapes.spruce.wide,
    { hull } = shapeRow.parse(grown.spruce);
  group.add(await treeOf("spruce", high, wide));
  const count = 160,
    points = Array.from({ length: count }, (_, k) => {
      const u = k / (count - 1),
        a = u * Math.PI * 16,
        r = wide * hullAt(hull, u) + 0.08;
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
  const [{ heap }, { built }, ice] = await Promise.all([
      import("../../place/nature/water/extruded-banks.ts"),
      import("../../place/nature/water/shore-meshes.ts"),
      import("../../place/nature/water/skate-facilities.ts"),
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
const OFF_SLOT = /^(hut|bench|fire|snow_slides|stage_\w+)$/;
const makeOf = async (name: string): Promise<THREE.Object3D> => {
  const festival = FESTIVAL.find((one) => one.name === name);
  if (festival) return festival.make();
  const extra = EXTRAS.find((one) => one.name === name);
  if (extra) return extraOf(name);
  if (name === "tug_rope") return rope();
  if (name === "snow_slides") {
    const [{ hillAt }, look] = await Promise.all([
        import("../../life/events/snow-slides/slide-hill.ts"),
        import("../../life/events/snow-slides/look.ts"),
      ]),
      hill = hillAt({ x: 0, y: 0, turn: 0 }, () => 0);
    if (!hill) throw new Error("no snow slides");
    const group = new THREE.Group(),
      white = new THREE.Mesh(look.snow(hill), look.snowy()),
      wood = new THREE.Mesh(look.timber(hill), look.wooden());
    group.add(white, wood);
    return group;
  }
  if (name.startsWith("carved_")) return carved(name.slice("carved_".length));
  const object = (await load(`kit/placed-${name}-close`)).clone(true);
  if (name.startsWith("lights_")) {
    const [{ stringBulbs }, { skin }] = await Promise.all([
      import("../../place/street/props/event-prop-shapes.ts"),
      import("../../place/street/props/prop-material.ts"),
    ]);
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
    ...[...PIECES.map((name) => ({ name, label: name.replaceAll("_", " ") })), ...EXTRAS, ...FESTIVAL].map(
      ({ name, label }): Exhibit =>
        sized({ id: `event:${name}`, name: label, kind: name, group: "Seasons and events", source: "event" }),
    ),
  ],
  make: async (id) => {
    const name = id.slice("event:".length);
    if (!PIECES.includes(name) && ![...EXTRAS, ...FESTIVAL].some((one) => one.name === name))
      throw new Error(`no event piece ${id}`);
    const made = await makeOf(name);
    if (!OFF_SLOT.test(name)) return made;
    const group = centred(made);
    group.userData = { ...made.userData };
    return group;
  },
};
