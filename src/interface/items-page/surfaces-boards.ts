import * as THREE from "three";
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import type { Role } from "../../place/buildings/interiors/surface-rows.ts";
import surfaces from "../../place/buildings/interiors/surfaces.json" with { type: "json" };
import { colourOf } from "./surfaces-colours.ts";

type LookRow = { [key: string]: unknown };
export type PavingRow = { wide: number; tint: string; picture?: string };
export const PAVING = patterns as Record<string, PavingRow>;
const TABLE = looks as Record<string, LookRow>;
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
const boardOf = (
  url: string,
  [width, height]: [number, number],
  colour: boolean,
  at: number,
  onSize?: (width: number) => void,
) => {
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
    const image = texture.image as { width?: number } | undefined;
    if (onSize && image?.width) onSize(image.width);
  });
  return mesh;
};
const captionOf = (text: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ink = canvas.getContext("2d") as CanvasRenderingContext2D,
    texture = new THREE.CanvasTexture(canvas),
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.675),
      new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
    ),
    draw = (value: string) => {
      ink.fillStyle = "#262d27";
      ink.fillRect(0, 0, 512, 96);
      ink.fillStyle = "#f7f4e9";
      ink.font = "600 34px system-ui";
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.fillText(value, 256, 48, 480);
      texture.needsUpdate = true;
    };
  texture.colorSpace = THREE.SRGBColorSpace;
  draw(text);
  mesh.position.set(0, 2.2, -0.1);
  return { mesh, draw };
};
export const pavingBoard = (name: string) => {
  const row = PAVING[name] ?? PAVING[Object.keys(PAVING).find((key) => (PAVING[key].picture ?? key) === name) ?? name],
    file = row?.picture ?? name,
    group = new THREE.Group(),
    width = 1.05,
    caption = captionOf(`${file} ${row?.wide ?? 0} m`),
    label = (px: number) => caption.draw(`${file} ${row?.wide ?? 0} m ${px} px`);
  group.name = `texture ${file}`;
  group.add(
    boardOf(`/paving/${file}.webp`, [width, width], true, -1.2, label),
    boardOf(`/paving/${file}-n.webp`, [width, width], false, 0),
    boardOf(`/paving/${file}-r.webp`, [width, width], false, 1.2),
    caption.mesh,
  );
  return group;
};
export const nordicBoard = (key: string) => {
  const coat = String(TABLE[key].coat),
    wide = TABLE[key].wide,
    group = new THREE.Group(),
    width = 1.3,
    caption = captionOf(`nordic ${coat} ${wide ?? 0} m`),
    label = (px: number) => caption.draw(`nordic ${coat} ${wide ?? 0} m ${px} px`);
  group.name = `texture nordic ${coat}`;
  group.add(
    boardOf(`/nordic/${coat}.webp`, [width, width], true, -0.75, label),
    boardOf(`/nordic/${coat}-n.webp`, [width, width], false, 0.75),
    caption.mesh,
  );
  return group;
};
export const insideBoard = async (role: Role) => {
  const { drawn } = await import("../../place/buildings/interiors/procedural-textures.ts"),
    row = surfaces[role] as { picture: string; size: number },
    texture = drawn(row.picture as Parameters<typeof drawn>[0]),
    group = new THREE.Group(),
    plane = new THREE.PlaneGeometry(1.8, 1.8),
    uv = plane.getAttribute("uv") as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) / texture.repeat.x, uv.getY(k) / texture.repeat.y);
  const mesh = new THREE.Mesh(
    plane,
    new THREE.MeshBasicMaterial({ color: colourOf("", role).colour, map: texture, side: THREE.DoubleSide }),
  );
  mesh.position.set(0, 1, 0);
  group.name = `texture inside ${row.picture}`;
  const caption = captionOf(`${row.picture} ${row.size} m, coloured for ${role}`);
  group.add(mesh, caption.mesh);
  return group;
};
