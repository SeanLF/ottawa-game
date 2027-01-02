import * as THREE from "three";
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import { house as madeHouse } from "../../place/buildings/houses/house-builder.ts";
import { skins } from "../../place/buildings/houses/house-materials.ts";
import { rows as houseRows } from "../../place/buildings/houses/house-schema.ts";
import { packs } from "../../place/buildings/houses/mesh-packing.ts";
import rawRows from "../../place/buildings/houses/rows.json" with { type: "json" };
import { huts as oldHuts } from "../../place/street/furniture/huts.ts";

const dyeColours = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
  const dye = geometry.getAttribute("dye"),
    color = new Float32Array((geometry.getAttribute("position") as THREE.BufferAttribute).count * 3);
  if (dye) for (let k = 0; k < dye.count; k += 1) color.set([dye.getX(k), dye.getY(k), dye.getZ(k)], k * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return geometry;
};

const oldGround = (): THREE.Group => {
  const group = new THREE.Group(),
    loader = new THREE.TextureLoader(),
    texture = (name: string, color: boolean) => {
      const map = loader.load(`/paving/${name}.webp`);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.flipY = false;
      if (color) map.colorSpace = THREE.SRGBColorSpace;
      return map;
    },
    plane = (width: number, depth: number, pattern: keyof typeof patterns, [x, y, z]: [number, number, number]) => {
      const row = patterns[pattern],
        file = "picture" in row ? row.picture : pattern,
        map = texture(file, true),
        normal = texture(`${file}-n`, false),
        rough = texture(`${file}-r`, false);
      map.repeat.set(width / row.wide, depth / row.wide);
      normal.repeat.copy(map.repeat);
      rough.repeat.copy(map.repeat);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: row.tint, map, normalMap: normal, roughnessMap: rough, roughness: 1 }),
      );
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
  group.name = "old city ground";
  plane(30, 22, "flags", [0, -0.12, 0]);
  plane(24, 18, "flags", [-3, 0, 2]);
  plane(30, 4, "cobbles", [0, -0.08, 9]);
  plane(6, 18, "cobbles", [12, -0.08, 2]);
  const stone = new THREE.MeshStandardMaterial({ color: 0x5d5e63, roughness: 0.95 });
  for (const [w, d, x, z] of [
    [24, 0.22, -3, 7],
    [0.22, 18, 9, 2],
  ] as const) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), stone);
    kerb.position.set(x, -0.06, z);
    kerb.receiveShadow = true;
    group.add(kerb);
  }
  return group;
};

const oldHouse = (): THREE.Group => {
  const group = new THREE.Group(),
    list = houseRows.parse(rawRows),
    real = list.find((row) => row.name === "Earl of Sussex") ?? list[0],
    ring = {
      sides: [
        { a: [-6, -4] as const, b: [6, -4] as const, foot: 0 },
        { a: [6, -4] as const, b: [6, 4] as const, foot: 0 },
        { a: [6, 4] as const, b: [-6, 4] as const, foot: 0 },
        { a: [-6, 4] as const, b: [-6, -4] as const, foot: 0 },
      ],
      base: 0,
      from: 0,
      top: 7.4,
    },
    row = {
      ...real,
      pictures: [{ on: 1, file: "", credit: "", line: [-6, -4, 6, -4] as [number, number, number, number] }],
    },
    sink = madeHouse({
      row,
      ring,
      shut: [false, false, false, false],
      seed: 3,
      room: 12,
      rooms: [[], [], [], []],
      fine: true,
    }),
    packed = packs([{ sink, home: [0, 0, 0] }])[0];
  group.name = "old house";
  const meshOf = (part: NonNullable<typeof packed.solid>, material: THREE.Material, shadow: boolean): THREE.Mesh => {
    const geometry = new THREE.BufferGeometry();
    for (const { name, list: own, width, share } of part.parts) {
      if (name === "color" || name === "normal") {
        const scale = name === "color" ? 65535 : 127,
          many = new Float32Array(own.length);
        for (let k = 0; k < own.length; k += 1) many[k] = own[k] / scale;
        geometry.setAttribute(name, new THREE.BufferAttribute(many, width));
      } else {
        geometry.setAttribute(name, new THREE.BufferAttribute(own, width, share));
      }
    }
    geometry.setIndex(new THREE.BufferAttribute(part.index, 1));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  };
  if (packed.solid) group.add(meshOf(packed.solid, skins.walls, true));
  if (packed.glass) group.add(meshOf(packed.glass, skins.glass, false));
  return group;
};

const oldHut = (): THREE.Group => {
  const group = new THREE.Group(),
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }),
    mesh = new THREE.Mesh(dyeColours(oldHuts.hut_red()), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.name = "old market hut";
  return group;
};

export const oldBuilders: Record<string, () => THREE.Object3D> = {
  ground: oldGround,
  house: oldHouse,
  hut: oldHut,
};
