import * as THREE from "three";
import { float, positionWorld } from "three/tsl";
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import type { MaterialName } from "../../base/contracts/material-looks.ts";
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import { holder } from "../../base/core/placeholder-texture.ts";
import { iceLook } from "../../base/drawing/shader-nodes/ice-shader.ts";
import { named } from "../../base/drawing/shader-nodes/material-names.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import type { Role } from "../../place/buildings/interiors/surface-rows.ts";
import surfaces from "../../place/buildings/interiors/surfaces.json" with { type: "json" };
import type { Exhibit } from "./layout.ts";
import { centred, type Source } from "./source.ts";
import { insideBoard, nordicBoard, PAVING, pavingBoard } from "./surfaces-boards.ts";
import { colourOf, insideLook } from "./surfaces-colours.ts";
import { coverPiece, flagPiece, SEE, shrubPiece, treePiece } from "./surfaces-specials.ts";

type LookRow = { kind: string; [key: string]: unknown };
const TABLE = looks as Record<string, LookRow>,
  keysOf = (kind: string): string[] => Object.keys(TABLE).filter((key) => TABLE[key].kind === kind),
  FLOOR = new THREE.BoxGeometry(3, 0.08, 3),
  WALL = new THREE.BoxGeometry(2, 2, 0.08);

const fill = (geometry: THREE.BufferGeometry, name: string, size: number, value: number) => {
  const count = geometry.attributes.position.count;
  geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size).fill(value), size));
  return geometry;
};
const coloured = (geometry: THREE.BufferGeometry, size = 3) => fill(geometry, "color", size, 1);
const filled = (geometry: THREE.BufferGeometry, name: string, size: number, value: number | number[]) => {
  const count = geometry.attributes.position.count,
    data = new Float32Array(count * size);
  for (let k = 0; k < count; k += 1)
    data.set(typeof value === "number" ? new Array(size).fill(value) : value, k * size);
  geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
  return geometry;
};
const walled = (geometry: THREE.BufferGeometry) => {
  for (const [name, size] of [
    ["who", 4],
    ["how", 4],
    ["foot", 2],
    ["mid", 2],
  ] as const)
    fill(geometry, name, size, 0);
  return geometry;
};
const rgbOf = (hex: string): [number, number, number] => {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255,
    g = Number.parseInt(hex.slice(3, 5), 16) / 255,
    b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  return [r, g, b];
};
const tintGeometry = (geometry: THREE.BufferGeometry, hex: string, kind: string) => {
  const [r, g, b] = rgbOf(hex),
    size = kind === "piece" || kind === "masonry" || kind === "thing" || kind === "placed" ? 4 : 3;
  if (!geometry.getAttribute("color")) coloured(geometry, size);
  const attr = geometry.getAttribute("color") as THREE.BufferAttribute;
  for (let k = 0; k < attr.count; k += 1) attr.setXYZW(k, r, g, b, kind === "thing" ? 0 : 1);
  attr.needsUpdate = true;
  if ((kind === "thing" || kind === "placed") && geometry.getAttribute("dye")) filled(geometry, "dye", 4, [r, g, b, 0]);
  return geometry;
};
const projected = (geometry: THREE.BufferGeometry, size: number) => {
  const at = geometry.getAttribute("position"),
    normal = geometry.getAttribute("normal"),
    uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let k = 0; k < at.count; k += 1) {
    const nx = Math.abs(normal.getX(k)),
      ny = Math.abs(normal.getY(k)),
      x = at.getX(k),
      y = at.getY(k),
      z = at.getZ(k);
    if (ny > 0.5) uv.setXY(k, (x + 1.5) / size, (z + 1.5) / size);
    else if (nx > 0.5) uv.setXY(k, (z + 1.5) / size, (y + 1) / size);
    else uv.setXY(k, (x + 1.5) / size, (y + 1) / size);
  }
  uv.needsUpdate = true;
  return geometry;
};
type ExhibitShape = "floor" | "wall" | "ball";
const ballGeometry = () => new THREE.SphereGeometry(0.42, 24, 16);
const pieceWith = (key: string, material: THREE.Material, shape: ExhibitShape, uvSize?: number) => {
  const kind = TABLE[key]?.kind ?? "plain",
    colour = colourOf(key);
  const dress = (geo: THREE.BufferGeometry) => {
    const out = kind === "brick" || kind === "roof" ? walled(coloured(geo)) : coloured(geo, 4);
    dressedGeometry(out, kind);
    if (colour.missing === false && ["house", "piece", "masonry", "thing", "placed", "glow"].includes(kind))
      tintGeometry(out, colour.colour, kind);
    if (uvSize) projected(out, uvSize);
    return out;
  };
  const mesh = new THREE.Mesh(
    dress(shape === "floor" ? FLOOR.clone() : shape === "wall" ? WALL.clone() : ballGeometry()),
    material,
  );
  if (shape === "floor") {
    mesh.rotation.x = -Math.PI / 3;
    mesh.position.set(0, 0.9, 0.1);
  } else if (shape === "wall") mesh.position.set(0, 1, -0.7);
  else mesh.position.set(0, 0.45, 0);
  const group = new THREE.Group();
  group.name = key;
  group.add(mesh);
  return group;
};
const toldTexture = (rgba: [number, number, number, number]) => {
  const texture = holder(...rgba);
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, needsUpdate: true });
  return texture;
};
const grassMaterial = () => {
  const material = named("ground", new THREE.MeshStandardMaterial({ roughness: 1 })) as THREE.MeshStandardMaterial;
  material.userData.told = {
    air: { value: toldTexture([128, 128, 128, 255]) },
    drive: { value: toldTexture([0, 255, 0, 255]) },
    pave: { value: toldTexture([0, 0, 0, 255]) },
    mask: { value: toldTexture([0, 0, 0, 255]) },
    kerb: { value: 1 },
  };
  return material;
};
const iceMaterial = () =>
  new Surface("ice", () => {
    const ice = iceLook(positionWorld.xz, float(-1));
    return { look: "ice", pixel: ice.colour, rough: ice.rough };
  });

export const materialFor = (key: string): THREE.Material => {
  const kind = TABLE[key]?.kind,
    tinted = (material: THREE.Material) => {
      const { colour } = colourOf(key);
      if (material instanceof THREE.MeshStandardMaterial) material.color.set(colour);
      return material;
    };
  if (kind === "ground") return grassMaterial();
  if (kind === "water") return named(key as MaterialName, new THREE.MeshStandardMaterial({ roughness: 0.06 }));
  if (kind === "house" || kind === "piece" || kind === "masonry" || kind === "thing" || kind === "placed")
    return named(
      key as MaterialName,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
      }),
    );
  if (kind === "glow")
    return tinted(named(key as MaterialName, new THREE.MeshStandardMaterial({ vertexColors: true })));
  return tinted(named(key as MaterialName, new THREE.MeshStandardMaterial()));
};

const dressedGeometry = (geometry: THREE.BufferGeometry, kind: string) => {
  if (kind === "piece") {
    coloured(geometry, 4);
    fill(geometry, "_wall", 4, 0);
  } else if (kind === "masonry") {
    coloured(geometry, 4);
    fill(geometry, "look", 4, 0);
  } else if (kind === "placed" || kind === "thing") {
    coloured(geometry, 4);
    if (kind === "thing") {
      filled(geometry, "dye", 4, [0.5, 0.5, 0.5, 0]);
      filled(geometry, "tone", 4, [1, 1, 1, 1]);
    }
  } else if (kind === "brick" || kind === "roof") {
    walled(geometry);
  } else if (kind === "leaf") {
    coloured(geometry, 3);
    fill(geometry, "tree", 4, 0);
    fill(geometry, "kind", 4, 0);
  } else if (kind === "blade") {
    coloured(geometry, 3);
  } else if (kind === "sign") {
    fill(geometry, "cell", 3, 0);
    fill(geometry, "board", 3, 0.55);
    fill(geometry, "ink", 3, 0.9);
  } else if (kind === "flag") {
    fill(geometry, "flag", 1, 0);
  } else if (kind === "cover") {
    fill(geometry, "mark", 4, 0);
  } else coloured(geometry, 3);
  return geometry;
};

const SHAPES = {
  ball: () => new THREE.SphereGeometry(0.42, 24, 16),
  cube: () => new THREE.BoxGeometry(0.75, 0.75, 0.75),
  wall: () => new THREE.BoxGeometry(2, 2, 0.08),
  strip: () => new THREE.BoxGeometry(2.4, 0.03, 0.3),
} as const;
type Shape = keyof typeof SHAPES;
const shaderPiece = (key: string, kind: string, material: THREE.Material, shapes: readonly Shape[]) => {
  const group = new THREE.Group();
  group.name = key;
  shapes.forEach((name, at) => {
    const geometry = dressedGeometry(SHAPES[name](), kind),
      mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((at - (shapes.length - 1) / 2) * 1.15, name === "wall" ? 1 : 0.45, name === "wall" ? -0.5 : 0);
    if (name !== "wall") mesh.position.y = { ball: 0.45, cube: 0.4, strip: 0.05 }[name];
    group.add(mesh);
  });
  return group;
};
const SHAPES_FOR: Partial<Record<string, readonly Shape[]>> = {
  sign: ["wall"],
  flag: ["wall"],
  cover: ["cube"],
  blade: ["wall"],
  line: ["strip"],
  water: ["wall"],
  glass: ["cube", "wall"],
  house: ["ball", "cube", "wall"],
  fountain: ["ball"],
};

const plainSnow = () => new Surface("snow", () => ({ look: "snow" }));
const nonePiece = async (key: string) => {
  if (key === "rink") return pieceWith(key, iceMaterial(), "floor");
  if (key === "bank") return pieceWith(key, plainSnow(), "floor");
  if (key === "tree-flat") return treePiece(key, "spruce");
  return shaderPiece(key, "plain", grassMaterial(), ["ball"]);
};
const shaderOf = async (key: string) => {
  const kind = TABLE[key].kind;
  if (kind === "shrub") return shrubPiece(key);
  if (kind === "leaf") return treePiece(key, "maple");
  if (kind === "bark") return treePiece(key, "spruce");
  if (kind === "flag") return centred(await flagPiece(key));
  if (kind === "cover") return coverPiece(key);
  if (kind === "none") return nonePiece(key);
  const shapes = SHAPES_FOR[kind] ?? (["ball", "cube", "wall"] as const);
  return shaderPiece(key, kind === "ground" ? "plain" : kind, materialFor(key), shapes);
};

const HOUSE_TEXTURES = Object.keys(TABLE).filter((key) => {
  const coat = String(TABLE[key].coat);
  return (
    TABLE[key].kind === "house" &&
    coat !== "paint" &&
    coat !== "glass" &&
    coat !== "lit" &&
    coat !== "shop" &&
    coat !== "glow"
  );
});
const INSIDE = Object.keys(surfaces) as Role[];
const SPECIAL = new Set([
  "leaf",
  "bark",
  "shrub",
  "blade",
  "glass",
  "glow",
  "sign",
  "flag",
  "cover",
  "line",
  "fountain",
  "none",
]);
const ROLE_SHAPE: Partial<Record<Role, ExhibitShape>> = {
  stone: "floor",
  marble: "floor",
  carpet: "floor",
  wood: "floor",
  moss: "floor",
  ruby: "floor",
  vault: "wall",
  trim: "wall",
  paint: "wall",
  cloth: "wall",
  metal: "ball",
  glass: "ball",
  frost: "ball",
  glow: "ball",
};
const surfaceShape = (kind: string): ExhibitShape => {
  if (["paving", "road", "water", "ground"].includes(kind)) return "floor";
  if (["house", "brick", "roof", "piece", "masonry"].includes(kind)) return "wall";
  return "ball";
};
const entries = (): {
  id: string;
  name: string;
  kind: string;
  group?: string;
  make: () => THREE.Object3D | Promise<THREE.Object3D>;
}[] => {
  const used = new Set<string>();
  const fromKey = (key: string) => ({
    id: `surface:shader:${key}`,
    name: key,
    kind: TABLE[key].kind,
    group: SPECIAL.has(TABLE[key].kind) ? "Special shaders" : "Surfaces",
    make: () => shaderOf(key),
  });
  for (const key of [...keysOf("road"), ...keysOf("water"), ...keysOf("house"), ...keysOf("brick"), ...keysOf("roof")])
    used.add(key);
  for (const pattern of Object.keys(patterns)) used.add(`paving ${pattern}`);
  const rest = Object.keys(TABLE).filter((key) => !used.has(key) && !SEE[key]);
  const pavingRows = Object.keys(patterns).map((pattern) => {
      const key = `paving ${pattern}`;
      return {
        id: `surface:paving:${pattern}`,
        name: key,
        kind: key,
        make: () => pieceWith(key, materialFor(key), "floor"),
      };
    }),
    lookRows = [...keysOf("road"), ...keysOf("water")].map((key) => ({
      id: `surface:look:${key}`,
      name: key,
      kind: key,
      make: () => pieceWith(key, materialFor(key), surfaceShape(TABLE[key].kind)),
    })),
    houseRows = keysOf("house").map((key) => ({
      id: `surface:house:${key}`,
      name: key,
      kind: key,
      make: () => pieceWith(key, materialFor(key), "wall"),
    })),
    shellRows = [...keysOf("brick"), ...keysOf("roof")].map((key) => ({
      id: `surface:shell:${key}`,
      name: key,
      kind: key,
      make: () => pieceWith(key, materialFor(key), "wall"),
    })),
    plainRows = [
      { id: "surface:grass", name: "grass", kind: "grass", make: () => pieceWith("grass", grassMaterial(), "floor") },
      { id: "surface:snow", name: "snow", kind: "snow", make: () => pieceWith("snow", plainSnow(), "floor") },
      { id: "surface:ice", name: "ice", kind: "ice", make: () => pieceWith("ice", iceMaterial(), "floor") },
    ],
    insideRows = INSIDE.map((role) => ({
      id: `surface:inside:${role}`,
      name: `inside ${role}`,
      kind: role,
      make: async () => {
        const { dressed } = await import("../../place/buildings/interiors/surfaces.ts"),
          made = pieceWith(
            `inside ${role}`,
            dressed(undefined, insideLook())[role],
            ROLE_SHAPE[role] ?? "floor",
            surfaces[role].size,
          );
        const colour = colourOf("", role);
        if (colour.missing)
          made.children.forEach((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.geometry) tintGeometry(mesh.geometry, colour.colour, "plain");
          });
        return made;
      },
    }));
  return [
    ...pavingRows,
    ...lookRows,
    ...houseRows,
    ...shellRows,
    ...plainRows,
    ...insideRows,
    ...rest.map(fromKey),
    ...[...new Set(Object.keys(PAVING).map((name) => PAVING[name].picture ?? name))].map((file) => ({
      id: `surface:texture:paving:${file}`,
      name: `paving ${file}`,
      kind: file,
      group: "Textures",
      make: async () => pavingBoard(file),
    })),
    ...HOUSE_TEXTURES.map((key) => ({
      id: `surface:texture:nordic:${String(TABLE[key].coat)}`,
      name: `nordic ${String(TABLE[key].coat)}`,
      kind: key,
      group: "Textures",
      make: async () => nordicBoard(key),
    })),
    ...INSIDE.filter((role) => "picture" in (surfaces[role] as Record<string, unknown>)).map((role) => ({
      id: `surface:texture:inside:${role}`,
      name: `inside ${role}`,
      kind: role,
      group: "Textures",
      make: async () => insideBoard(role),
    })),
  ];
};

const built = entries();
const makers = new Map(built.map(({ id, make }) => [id, make]));

export const surfaceSource: Source = {
  name: "surface",
  list: async (): Promise<Exhibit[]> => {
    type Full = { id: string; name: string; kind: string; group?: string };
    return (built as Full[]).map(({ id, name, kind, group }) => ({
      id,
      name,
      kind,
      group: group ?? "Surfaces",
      source: "surface",
      radius: 2.6,
      height: 2.2,
    }));
  },
  make: async (id) => {
    const make = makers.get(id);
    if (!make) throw new Error(`no surface ${id}`);
    return make();
  },
};
