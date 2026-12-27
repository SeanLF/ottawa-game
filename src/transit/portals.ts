import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import { OAK, WHITE } from "../water/kinds";
import { built } from "../water/stone";
import { beam, DREAM, heap, TODAY } from "../water/sweep";
import { doorOf, type Hall, halls, spotOf } from "./concourse";

const RED = "#c8202f",
  INK = "#23262a",
  PAPER = "#f3efe6",
  HEAD = 0.42,
  OUT = 0.06,
  DISC = 0.24;
const drawn = (wide: number, high: number, draw: (pen: OffscreenCanvasRenderingContext2D) => void): THREE.Material => {
  const canvas = new OffscreenCanvas(wide, high),
    pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas for the station signs");
  draw(pen);
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.6,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.3,
  });
};
/** The round mark of the trains: a red ring on white. */
const mark = (pen: OffscreenCanvasRenderingContext2D, x: number, y: number, r: number): void => {
  pen.fillStyle = PAPER;
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = RED;
  pen.lineWidth = r * 0.3;
  pen.beginPath();
  pen.arc(x, y, r * 0.66, 0, Math.PI * 2);
  pen.stroke();
};
const board = (text: string, marked: boolean): THREE.Material =>
  drawn(1024, 200, (pen) => {
    pen.fillStyle = INK;
    pen.fillRect(0, 0, 1024, 200);
    if (marked) mark(pen, 110, 100, 78);
    pen.fillStyle = PAPER;
    pen.font = `600 ${marked ? 104 : 84}px 'Helvetica Neue', Arial, sans-serif`;
    pen.textBaseline = "middle";
    pen.textAlign = marked ? "left" : "center";
    pen.fillText(text, marked ? 230 : 512, 106, marked ? 760 : 960);
  });
const RATIO = 200 / 1024,
  plate = new THREE.PlaneGeometry(1, RATIO),
  disc = new THREE.CylinderGeometry(DISC, DISC, 0.05, 40).rotateX(Math.PI / 2);
/** Puts a flat thing where people read it: its front looks along (nx, ny). */
const facing = (m: THREE.Mesh, [x, y]: readonly number[], z: number, nx: number, ny: number): THREE.Mesh => {
  m.position.set(x, z, -y);
  m.rotation.y = Math.atan2(nx, -ny);
  return m;
};
const signs = (h: Hall): THREE.Object3D[] => {
  const [c, s] = h.along,
    name = board(h.name, true),
    side = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.6 }),
    face = drawn(256, 256, (pen) => {
      pen.fillStyle = PAPER;
      pen.fillRect(0, 0, 256, 256);
      mark(pen, 128, 128, 126);
    });
  const large = (
    at: readonly number[],
    z: number,
    nx: number,
    ny: number,
    wide: number,
    m: THREE.Material,
  ): THREE.Mesh => {
    const p = facing(new THREE.Mesh(plate, m), at, z, nx, ny);
    p.scale.setScalar(wide);
    return p;
  };
  return [
    large(spotOf(h, -OUT, 0), h.roof - HEAD / 2, -c, -s, 1.9, name),
    ...[1, -1].map((v) =>
      facing(
        new THREE.Mesh(disc, [side, face, face]),
        spotOf(h, -0.4, v * (doorOf.half + 0.25)),
        h.roof - DISC - 0.04,
        -s,
        c,
      ),
    ),
    ...h.to.map((text, k) => {
      const v = k ? -1 : 1;
      return large(
        spotOf(h, (doorOf.bay + 1.6) / 2, v * (doorOf.side - 0.05)),
        h.roof - 0.24,
        s * v,
        -c * v,
        2.2,
        board(text, false),
      );
    }),
    ...h.mouths.map(([x, y, z, nx, ny]) =>
      large([x + nx * OUT, y + ny * OUT], z, nx, ny, h.level - z > 1 ? 2.3 : 1.9, name),
    ),
  ];
};
/** What tells him that a hall is there: the beam over its door, the mark and the name on it, the way to each platform, and the posts at the top of the stairs. */
export const portals = (scene: THREE.Object3D): THREE.Group => {
  const group = new THREE.Group(),
    h = heap();
  scene.add(group);
  for (const hall of halls) {
    const { floor, roof, level } = hall,
      at = (u: number, v: number, z: number): [number, number, number] => [...spotOf(hall, u, v), z];
    for (const [kind, show] of [
      [WHITE, TODAY],
      [OAK, DREAM],
    ] as const) {
      beam(
        h,
        at(doorOf.deep / 2, -doorOf.half, roof - HEAD),
        at(doorOf.deep / 2, doorOf.half, roof - HEAD),
        doorOf.deep + 0.04,
        HEAD,
        kind,
        floor,
        show,
      );
      for (const v of [1, -1])
        beam(
          h,
          at(-0.03, v * doorOf.half, floor - 0.35),
          at(doorOf.deep + 0.03, v * doorOf.half, floor - 0.35),
          0.42,
          roof - floor + 0.35,
          kind,
          floor,
          show,
        );
      for (const v of [1, -1])
        for (const edge of [doorOf.near - doorOf.deep / 2, doorOf.away + doorOf.deep / 2])
          beam(
            h,
            at(doorOf.end - 0.02, edge * v, level),
            at(doorOf.end + 0.38, edge * v, level),
            0.4,
            1.08,
            kind,
            level,
            show,
          );
    }
    for (const m of signs(hall)) group.add(m);
  }
  group.add(built(h));
  return group;
};
