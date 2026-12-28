import * as THREE from "three";
import { float, positionWorld } from "three/tsl";
import looks from "../contracts/material-looks.json" with { type: "json" };
import patterns from "../contracts/paving-patterns.json" with { type: "json" };
import { holder } from "../core/holder.ts";
import { iceLook } from "../draw/blocks/ice.ts";
import { named } from "../draw/blocks/named.ts";
import { Surface } from "../draw/blocks/surface.ts";
import type { MaterialName } from "../contracts/material-looks.ts";
import surfaces from "../inside/surfaces.json" with { type: "json" };
import type { Role } from "../inside/surface-rows.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";
import { coverPiece, flagPiece, SEE, shrubPiece, SHRUBS, treePiece } from "./items-surfaces-specials.ts";
import { colourOf, insideLook } from "./items-surfaces-colours.ts";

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
  if (kind === "thing" || kind === "placed") {
    if (geometry.getAttribute("dye")) filled(geometry, "dye", 4, [r, g, b, 0]);
  }
  return geometry;
};
const FLOOR_ONLY = new Set(["ground", "road", "water", "paving"]);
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
const pairWith = (key: string, material: THREE.Material, size = 3, uvSize?: number) => {
  const kind = TABLE[key]?.kind ?? "plain",
    colour = colourOf(key);
  const shape = (geo: THREE.BufferGeometry) => {
    const out = size === 3 ? coloured(geo) : walled(coloured(geo));
    dressedGeometry(out, kind);
    if (colour.missing === false && ["house", "piece", "masonry", "thing", "placed", "glow"].includes(kind))
      tintGeometry(out, colour.colour, kind);
    if (uvSize) projected(out, uvSize);
    return out;
  };
  const group = new THREE.Group();
  group.name = key;
  if (FLOOR_ONLY.has(kind)) {
    const plate = new THREE.Mesh(shape(FLOOR.clone()), material);
    plate.rotation.x = -Math.PI / 3;
    plate.position.set(0, 0.9, 0.1);
    group.add(plate);
    return group;
  }
  const floor = new THREE.Mesh(shape(FLOOR.clone()), material),
    wall = new THREE.Mesh(shape(WALL.clone()), material);
  floor.position.set(0, 0.04, 0.8);
  wall.position.set(0, 1, -0.7);
  group.add(floor, wall);
  return group;
};

const toldTexture = (rgba: [number, number, number, number]) => {
  const texture = holder(...rgba);
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, needsUpdate: true });
  return texture;
};
const grassMaterial = () => {
  const material = named(
    "ground",
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }),
  ) as THREE.MeshStandardMaterial;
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
  new Surface(
    "ice",
    () => {
      const ice = iceLook(positionWorld.xz, float(-1));
      return { look: "ice", pixel: ice.colour, rough: ice.rough };
    },
    THREE.DoubleSide,
  );

const materialFor = (key: string): THREE.Material => {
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
        side: THREE.DoubleSide,
      }),
    );
  if (kind === "glow")
    return tinted(named(key as MaterialName, new THREE.MeshStandardMaterial({ vertexColors: true })));
  return tinted(named(key as MaterialName, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })));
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
} as const;
type Shape = keyof typeof SHAPES;
const shaderPiece = (key: string, kind: string, material: THREE.Material, shapes: readonly Shape[]) => {
  const group = new THREE.Group();
  group.name = key;
  shapes.forEach((name, at) => {
    const geometry = dressedGeometry(SHAPES[name](), kind),
      mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((at - (shapes.length - 1) / 2) * 1.15, name === "wall" ? 1 : 0.45, name === "wall" ? -0.5 : 0);
    if (name !== "wall") mesh.position.y = name === "ball" ? 0.45 : 0.4;
    group.add(mesh);
  });
  return group;
};
const SHAPES_FOR: Partial<Record<string, readonly Shape[]>> = {
  sign: ["wall"],
  flag: ["wall"],
  cover: ["cube"],
  blade: ["wall"],
  line: ["wall"],
  water: ["wall"],
  glass: ["cube", "wall"],
  house: ["ball", "cube", "wall"],
  fountain: ["ball"],
};

const plainSnow = () => new Surface("snow", () => ({ look: "snow" }), THREE.DoubleSide);
const nonePiece = async (key: string) => {
  if (key === "rink") return pairWith(key, iceMaterial());
  if (key === "bank") return pairWith(key, plainSnow());
  if (key === "tree-flat") return treePiece(key, "spruce");
  return shaderPiece(key, "plain", grassMaterial(), ["ball"]);
};
const shaderOf = async (key: string) => {
  const kind = TABLE[key].kind;
  if (kind === "shrub" || SHRUBS.has(key)) return shrubPiece(key);
  if (kind === "leaf") return treePiece(key, "maple");
  if (kind === "bark") return treePiece(key, "spruce");
  if (kind === "flag") return flagPiece(key);
  if (kind === "cover") return coverPiece(key);
  if (kind === "none") return nonePiece(key);
  const shapes = SHAPES_FOR[kind] ?? (["ball", "cube", "wall"] as const);
  return shaderPiece(key, kind === "ground" ? "plain" : kind, materialFor(key), shapes);
};

type PavingRow = { wide: number; tint: string; picture?: string };
const PAVING = patterns as Record<string, PavingRow>;
const HOUSE_TEXTURES = keysOf("house").filter((key) => {
  const coat = String(TABLE[key].coat);
  return coat !== "paint" && coat !== "glass" && coat !== "lit" && coat !== "shop" && coat !== "glow";
});
const loader = new THREE.TextureLoader();
const loadMap = (url: string, colour: boolean) =>
  loader.loadAsync(url).then(
    (t) => {
      Object.assign(t, {
        colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      });
      return t;
    },
    () => null,
  );
const boardOf = (width: number, height: number, url: string, colour: boolean, at: number) => {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x999999, side: THREE.DoubleSide }),
  );
  mesh.position.set(at, height / 2, 0);
  void loadMap(url, colour).then((texture) => {
    if (!texture) return;
    const material = mesh.material as THREE.MeshBasicMaterial;
    material.map = texture;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  });
  return mesh;
};
const captionOf = (text: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ink = canvas.getContext("2d") as CanvasRenderingContext2D;
  ink.fillStyle = "#262d27";
  ink.fillRect(0, 0, 512, 96);
  ink.fillStyle = "#f7f4e9";
  ink.font = "600 34px system-ui";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText(text, 256, 48, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.675),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
  );
  mesh.position.set(0, 2.2, -0.1);
  return mesh;
};
const pavingBoard = (name: string) => {
  const row = PAVING[name] ?? PAVING[Object.keys(PAVING).find((key) => (PAVING[key].picture ?? key) === name) ?? name],
    file = row?.picture ?? name,
    group = new THREE.Group(),
    width = 1.05;
  group.name = `texture ${file}`;
  group.add(
    boardOf(width, width, `/paving/${file}.webp`, true, -1.2),
    boardOf(width, width, `/paving/${file}-n.webp`, false, 0),
    boardOf(width, width, `/paving/${file}-r.webp`, false, 1.2),
    captionOf(`${file} ${row?.wide ?? "?"} m 512 px`),
  );
  return group;
};
const nordicBoard = (key: string) => {
  const coat = String(TABLE[key].coat),
    group = new THREE.Group(),
    width = 1.3;
  group.name = `texture nordic ${coat}`;
  group.add(
    boardOf(width, width, `/nordic/${coat}.webp`, true, -0.75),
    boardOf(width, width, `/nordic/${coat}-n.webp`, false, 0.75),
    captionOf(`nordic ${coat} ? m ? px`),
  );
  return group;
};
const insideBoard = async (role: Role) => {
  const { drawn } = await import("../inside/relief.ts"),
    row = surfaces[role] as { picture: string; size: number },
    texture = drawn(row.picture as Parameters<typeof drawn>[0]).clone(),
    group = new THREE.Group();
  Object.assign(texture, {
    repeat: new THREE.Vector2(1, 1),
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  texture.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
  );
  mesh.position.set(0, 1, 0);
  group.name = `texture inside ${row.picture}`;
  group.add(mesh, captionOf(`${row.picture} ${row.size} m 1024 px`));
  return group;
};

const INSIDE = Object.keys(surfaces) as Role[];
const entries = (): {
  id: string;
  name: string;
  kind: string;
  make: () => THREE.Object3D | Promise<THREE.Object3D>;
}[] => [
  ...Object.keys(patterns).map((pattern) => {
    const key = `paving ${pattern}`;
    return { id: `surface:paving:${pattern}`, name: key, kind: key, make: () => pairWith(key, materialFor(key)) };
  }),
  ...[...keysOf("road"), ...keysOf("water")].map((key) => ({
    id: `surface:look:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key)),
  })),
  ...keysOf("house").map((key) => ({
    id: `surface:house:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key)),
  })),
  ...[...keysOf("brick"), ...keysOf("roof")].map((key) => ({
    id: `surface:shell:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key), 4),
  })),
  { id: "surface:grass", name: "grass", kind: "grass", make: () => pairWith("surface:grass", grassMaterial()) },
  {
    id: "surface:snow",
    name: "snow",
    kind: "snow",
    make: () => pairWith("surface:snow", plainSnow()),
  },
  { id: "surface:ice", name: "ice", kind: "ice", make: () => pairWith("surface:ice", iceMaterial()) },
  ...INSIDE.map((role) => ({
    id: `surface:inside:${role}`,
    name: `inside ${role}`,
    kind: role,
    make: async () => {
      const { dressed } = await import("../inside/surfaces.ts"),
        made = pairWith(`inside ${role}`, dressed(undefined, insideLook())[role], 3, surfaces[role].size);
      const colour = colourOf("", role);
      if (colour.missing)
        made.children.forEach((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.geometry) tintGeometry(mesh.geometry, colour.colour, "plain");
        });
      return made;
    },
  })),
  ...Object.keys(TABLE).map((key) => ({
    id: `surface:shader:${key}`,
    name: SEE[key] ? `${key} (see ${SEE[key]})` : key,
    kind: TABLE[key].kind,
    group: "Shaders",
    make: () => shaderOf(key),
  })),
  ...INSIDE.map((role) => ({
    id: `surface:shader:inside:${role}`,
    name: `inside ${role}`,
    kind: role,
    group: "Shaders",
    make: async () => {
      const { dressed } = await import("../inside/surfaces.ts");
      return shaderPiece(`inside ${role}`, "plain", dressed(undefined, insideLook())[role], ["ball", "cube", "wall"]);
    },
  })),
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
