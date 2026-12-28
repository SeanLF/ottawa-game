import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import type { Built } from "./corner-build.ts";
import type { kit } from "./corner-build.ts";

export const house = (built: Built, tools: ReturnType<typeof kit>): THREE.Group => {
  const group = new THREE.Group(),
    { box, flat, stretch, lamp, tube } = tools,
    add = (...meshes: THREE.Object3D[]) => {
      group.add(...meshes);
    };
  group.name = "brick bakery house";
  add(flat(11.4, 7.4, "wood-planks", 0, 0.06, 0));
  add(box(12, 6.2, 0.32, "brick-red", 0, 3.1, -3.84));
  add(box(0.32, 6.2, 8, "brick-red", -5.84, 3.1, 0));
  add(box(0.32, 6.2, 8, "brick-red", 5.84, 3.1, 0));
  add(box(0.6, 3.2, 0.32, "brick-red", -5.7, 1.6, 3.84));
  add(box(3.1, 3.2, 0.32, "brick-red", 4.45, 1.6, 3.84));
  add(box(6.4, 0.85, 0.32, "brick-red", -2.2, 0.425, 3.84));
  add(box(6.4, 0.45, 0.32, "brick-red", -2.2, 2.975, 3.84));
  add(box(0.5, 3.2, 0.32, "brick-red", 1.25, 1.6, 3.84));
  add(box(1.4, 0.75, 0.32, "brick-red", 2.2, 2.825, 3.84));
  add(box(12, 0.8, 0.32, "brick-red", 0, 3.6, 3.84));
  add(box(12, 0.5, 0.32, "brick-red", 0, 5.95, 3.84));
  for (const [x, width] of [
    [-5.275, 1.45],
    [-1.9, 2.3],
    [1.9, 2.3],
    [5.275, 1.45],
  ] as const)
    add(box(width, 1.7, 0.32, "brick-red", x, 4.85, 3.84));
  add(box(11.3, 3.05, 0.06, "plaster", 0, 1.55, -3.63));
  add(box(0.05, 3.05, 7.4, "plaster", -5.64, 1.55, 0));
  add(box(0.05, 3.05, 7.4, "plaster", 5.64, 1.55, 0));
  add(box(11.4, 0.07, 7.4, "plaster", 0, 3.1, 0));
  add(box(13, 0.18, 8.8, "limestone", 0, 6.28, 0, 0.04));
  const roofFront = box(13.2, 0.18, 4.5, "metal-dark", 0, 6.95, 2.1, 0.04),
    roofBack = box(13.2, 0.18, 4.5, "metal-dark", 0, 6.95, -2.1, 0.04);
  roofFront.rotation.x = 0.32;
  roofBack.rotation.x = -0.32;
  add(roofFront, roofBack);
  add(box(6.7, 0.14, 0.62, "limestone", -2.2, 0.86, 4.12, 0.035));
  add(box(6.6, 0.1, 0.42, "wood-painted", -2.2, 2.71, 3.86, 0.02));
  add(box(6.5, 0.1, 0.42, "wood-painted", -2.2, 0.9, 3.86, 0.02));
  for (const x of [-5.4, -4.25, -3.1, -1.95, -0.8, 0.35, 1]) {
    const jamb = box(0.09, x === -5.4 || x === 1 ? 1.94 : 1.84, 0.3, "wood-painted", x, 1.8, 3.92, 0.025);
    add(jamb);
  }
  const glass = box(6.35, 1.84, 0.025, "glass", -2.2, 1.8, 3.85, 0);
  glass.castShadow = false;
  add(glass);
  add(box(0.11, 2.5, 0.32, "wood-painted", 1.5, 1.25, 3.86, 0.025));
  add(box(0.11, 2.5, 0.32, "wood-painted", 2.9, 1.25, 3.86, 0.025));
  add(box(1.5, 0.12, 0.32, "wood-painted", 2.2, 2.47, 3.86, 0.025));
  add(box(1.28, 2.36, 0.09, "wood-painted", 2.2, 1.18, 3.76, 0.02));
  const doorGlass = box(0.92, 1.2, 0.025, "glass", 2.2, 1.62, 3.85, 0);
  doorGlass.castShadow = false;
  add(doorGlass);
  add(box(0.05, 0.2, 0.06, "metal-dark", 2.68, 1.15, 3.68, 0.01));
  add(box(1.44, 0.09, 0.34, "limestone", 2.2, 0.045, 3.9, 0.02));
  for (const x of [-3.8, 0, 3.8]) {
    add(box(1.72, 0.13, 0.48, "limestone", x, 3.95, 4.02, 0.035));
    add(box(1.72, 0.15, 0.4, "limestone", x, 5.78, 4.02, 0.035));
    add(box(1.5, 0.08, 0.3, "wood-painted", x, 4.02, 3.9, 0.02));
    add(box(1.5, 0.08, 0.3, "wood-painted", x, 5.68, 3.9, 0.02));
    for (const side of [-0.73, 0.73]) add(box(0.08, 1.7, 0.3, "wood-painted", x + side, 4.85, 3.9, 0.02));
    add(box(0.05, 1.66, 0.2, "wood-painted", x, 4.85, 3.84, 0.015));
    add(box(1.42, 0.05, 0.2, "wood-painted", x, 4.85, 3.84, 0.015));
    const pane = box(1.44, 1.62, 0.025, "glass", x, 4.85, 3.85, 0);
    pane.castShadow = false;
    add(pane);
  }
  add(box(5.2, 0.09, 0.78, "wood-planks", -1.8, 1.06, 0.8, 0.03));
  add(box(4.6, 0.94, 0.65, "wood-painted", -1.8, 0.53, 0.8, 0.03));
  add(box(0.08, 0.9, 0.7, "wood-planks", -3.92, 0.53, 0.8, 0.02));
  add(box(0.08, 0.9, 0.7, "wood-planks", 0.32, 0.53, 0.8, 0.02));
  for (const x of [-4.1, -1.3, 1.5]) {
    const cord = tube(0.012, 0.5, "metal-dark", x, 2.55, 0.4, 6);
    add(cord);
    add(box(0.38, 0.12, 0.38, "metal-dark", x, 2.5, 0.4, 0.08));
    const bulb = box(0.22, 0.12, 0.22, "lamp", x, 2.38, 0.4, 0.06);
    bulb.castShadow = false;
    add(bulb);
    lamp(group, x, 2.35, 0.4, 0xffb45e, 20, 0.15);
  }
  const threshold = stretch(new THREE.PlaneGeometry(1.4, 0.1), 1.4, 0.1, "limestone");
  void threshold;
  return group;
};

const awning = (): THREE.Mesh => {
  const awningTexture = new THREE.CanvasTexture(
    (() => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 64;
      const ink = canvas.getContext("2d")!;
      for (let i = 0; i < 8; i += 1) {
        ink.fillStyle = i % 2 === 0 ? "#99332d" : "#f2f0e8";
        ink.fillRect(i * 64, 0, 64, 64);
      }
      return canvas;
    })(),
  );
  awningTexture.colorSpace = THREE.SRGBColorSpace;
  awningTexture.wrapS = THREE.RepeatWrapping;
  awningTexture.repeat.set(2, 1);
  const awningGeometry = new THREE.BufferGeometry();
  const awningWidth = 3.5,
    across = 64,
    along = 6,
    scallops = 12,
    positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= along; j += 1) {
    const v = j / along;
    for (let i = 0; i <= across; i += 1) {
      const t = i / across,
        x = -awningWidth / 2 + awningWidth * t,
        scallop = v === 1 ? Math.abs(Math.sin(t * Math.PI * scallops)) * 0.14 : 0,
        y = 2.62 + (2.12 - 2.62) * v - scallop * v,
        z = -1.18 + (0.55 + 1.18) * v;
      positions.push(x, y, z);
      uvs.push(t, 1 - v);
      if (i < across && j < along) {
        const a = j * (across + 1) + i,
          b = a + across + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  awningGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  awningGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  awningGeometry.setIndex(indices);
  awningGeometry.computeVertexNormals();
  const awning = new THREE.Mesh(
    awningGeometry,
    new THREE.MeshStandardMaterial({ map: awningTexture, roughness: 0.92, side: THREE.DoubleSide }),
  );
  awning.castShadow = true;
  awning.receiveShadow = true;
  awning.name = "awning";
  return awning;
};

export const hut = (built: Built, tools: ReturnType<typeof kit>): THREE.Group => {
  const group = new THREE.Group(),
    { box, flat, lamp } = tools,
    add = (...meshes: THREE.Object3D[]) => {
      group.add(...meshes);
    };
  group.name = "market hut";
  add(flat(3.1, 2.2, "wood-planks", 0, 0.04, 0));
  for (const x of [-1.55, 1.55]) {
    add(box(0.14, 2.45, 0.14, "wood-planks", x, 1.225, -1.05, 0.025));
    add(box(0.14, 2.15, 0.14, "wood-planks", x, 1.075, 1.0, 0.025));
  }
  for (const x of [-1.55, 1.55]) add(box(0.12, 0.12, 2.2, "wood-planks", x, 2.42, -0.02, 0.025));
  for (let i = 0; i < 6; i += 1) add(box(3.0, 0.16, 0.06, "wood-planks", 0, 0.16 + i * 0.18, -1.08, 0.02));
  for (const x of [-1.57, 1.57])
    for (let i = 0; i < 5; i += 1) add(box(0.06, 0.16, 2.0, "wood-planks", x, 0.15 + i * 0.18, 0, 0.02));
  add(box(3.12, 0.82, 0.56, "wood-planks", 0, 0.5, 0.78, 0.035));
  add(box(3.28, 0.1, 0.72, "wood-planks", 0, 0.98, 0.78, 0.035));
  for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) add(box(0.06, 0.78, 0.55, "wood-planks", x, 0.5, 0.78, 0.015));
  add(awning());
  add(box(0.28, 0.12, 0.28, "metal-dark", 1.48, 2.1, 1.02, 0.05));
  add(box(0.16, 0.22, 0.16, "lamp", 1.48, 2.02, 1.02, 0.05));
  lamp(group, 1.48, 1.95, 1.02, 0xffb45e, 18, 0);
  add(box(3.2, 0.06, 0.55, "wood-planks", 0, 1.1, -0.82, 0.02));
  add(box(3.2, 0.06, 0.55, "wood-planks", 0, 1.62, -0.82, 0.02));
  return group;
};

export const counter = (tools: ReturnType<typeof kit>): THREE.Group => {
  const group = new THREE.Group(),
    { box } = tools;
  group.add(box(4.8, 0.98, 0.72, "wood-painted", 0, 0.5, 0, 0.035));
  group.add(box(5, 0.1, 0.84, "wood-planks", 0, 1.04, 0, 0.035));
  group.add(box(4.86, 0.1, 0.08, "wood-planks", 0, 0.13, 0.4, 0.02));
  return group;
};

export const signTexture = (text: string): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 184;
  const ink = canvas.getContext("2d")!;
  ink.fillStyle = "#1f4d35";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#f2f0e8";
  ink.lineWidth = 10;
  ink.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ink.fillStyle = "#f2f0e8";
  ink.font = "700 86px system-ui";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 54);
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};

export const sign = (tools: ReturnType<typeof kit>, text: string): THREE.Group => {
  const group = new THREE.Group(),
    { tube, material, stretch } = tools;
  group.add(tube(0.055, 3.55, "metal-dark", 0, 0, 0));
  const plate = new THREE.Mesh(
    stretch(new THREE.BoxGeometry(2.3, 0.42, 0.05), 2.3, 0.42, "sign-green"),
    material("sign-green"),
  );
  plate.position.set(0, 3.22, 0);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);
  const map = signTexture(text),
    face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.36), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }));
  face.position.set(0, 3.22, 0.028);
  face.name = "street sign face";
  group.add(face);
  const back = face.clone();
  back.position.z = -0.028;
  back.rotation.y = Math.PI;
  group.add(back);
  return group;
};

export const flagTexture = async (): Promise<THREE.Texture | null> => {
  try {
    const image = new Image();
    image.src = "/embassy-flags.webp";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ink = canvas.getContext("2d")!;
    ink.drawImage(image, 256, 384, 128, 96, 0, 0, 1024, 512);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch {
    return null;
  }
};

export const flagpole = async (built: Built, tools: ReturnType<typeof kit>): Promise<THREE.Group> => {
  const group = new THREE.Group(),
    { tube, material } = tools,
    width = 1.6,
    height = 0.8;
  group.add(tube(0.06, 7, "white", 0, 0, 0));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), material("metal-dark"));
  cap.position.set(0, 7.05, 0);
  group.add(cap);
  const map = await flagTexture(),
    geometry = new THREE.PlaneGeometry(width, height, 18, 9).translate(width / 2, 0, 0),
    flagMaterial = new THREE.MeshStandardMaterial({
      map: map ?? undefined,
      color: map ? "#ffffff" : "#c8242c",
      side: THREE.DoubleSide,
      roughness: 0.88,
    }),
    mesh = new THREE.Mesh(geometry, flagMaterial);
  mesh.position.set(0.06, 6.3, 0);
  mesh.castShadow = true;
  mesh.name = "canada flag";
  group.add(mesh);
  const base = Float32Array.from(geometry.getAttribute("position").array as ArrayLike<number>);
  built.flags.push({ mesh, base, width, height });
  return group;
};
