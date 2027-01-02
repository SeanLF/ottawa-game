import * as THREE from "three";
import { me } from "../../../base/core/runtime-globals.ts";
import { standsFor } from "../../../base/replay/stand-in.ts";
import { GRAVE } from "../../police/war-memorial.ts";
import type { Module } from "..";

export const HOME = { x: -600, y: -200 };
const BLOCKS = [
  [6, 8, 16, 18],
  [-22, 4, -12, 24],
  [-8, -26, 12, -16],
  [22, -14, 32, 6],
  [-40, -20, -30, -6],
  [30, 20, 44, 34],
] as const;
export const blocked = (x: number, y: number): boolean =>
  BLOCKS.some(([a, b, c, d]) => x > HOME.x + a && x < HOME.x + c && y > HOME.y + b && y < HOME.y + d);
const fronts = BLOCKS.flatMap(([a, b, c, d]) => {
  const [x0, y0, x1, y1] = [HOME.x + a, HOME.y + b, HOME.x + c, HOME.y + d];
  return [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x1, y1, x0, y1],
    [x0, y1, x0, y0],
  ] as const;
});
const along = (at: { x: number; y: number }, off: number): number[] => {
  const line: number[] = [];
  for (let k = -400; k <= 400; k += 50) line.push(at.x + k, at.y + off);
  return line;
};
const WALKS = [along(HOME, -250), along(HOME, 210), along(HOME, 55), along(GRAVE, -52)].map((line) => [
  0,
  0,
  0,
  0,
  ...line,
]);

export interface Told {
  boards: unknown[];
  player: boolean;
  pitch: number;
}
export const siteOf = (told: Told, crowd: () => unknown) => {
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.1, 500),
    scene = new THREE.Scene(),
    pushed: number[][] = [];
  const stage = standsFor<Parameters<Module["start"]>[0]>({
    crowd,
    board: (now: unknown) => {
      told.boards.push(structuredClone(now));
    },
    free: (x: number, y: number) => !blocked(x, y),
    built: () => true,
    highway: () => false,
    water: () => false,
    ground: () => 0,
    shops: () => fronts,
    walks: () => WALKS,
    roads: () => [
      ["Bank Street", along(HOME, -250)],
      ["Elgin Street", along(HOME, 210)],
      ["Sparks Street", along(HOME, 55)],
      ["Queen Street", along(GRAVE, -52)],
    ],
    street: () => null,
    player: () => (told.player ? { x: me.x, y: me.y, still: true, rides: false } : null),
    pose: () => ({ x: me.x, y: me.y, z: 0, face: me.look, speed: 0, ahead: 0, drift: 0, stands: true, ride: null }),
    view: {
      scene,
      camera,
      wall: blocked,
      push: (dx: number, dy: number) => {
        pushed.push([dx, dy]);
        me.x += dx;
        me.y += dy;
      },
    },
  });
  const looks = (): void => {
    camera.position.set(me.x, 1.6, -me.y);
    camera.lookAt(me.x + Math.cos(me.look), 1.6 + told.pitch, -(me.y + Math.sin(me.look)));
    camera.updateMatrixWorld();
  };
  return { stage, camera, pushed, looks };
};
