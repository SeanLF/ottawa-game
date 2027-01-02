import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { homes } from "./far-homes.ts";
import { type Piece, UNIT, WORDS } from "./far-tiles.ts";

const AROUND = 12,
  piece = (): Piece => {
    const table = new Uint16Array(AROUND * WORDS);
    for (let k = 0; k < AROUND; k += 1) {
      const turn = (k * 2 * Math.PI) / AROUND;
      table.set(
        [(256 + 200 * Math.cos(turn)) * UNIT, (256 + 200 * Math.sin(turn)) * UNIT, 1000, 1000, 3000, 3500],
        k * WORDS,
      );
    }
    return { x: 0, y: 0, a: 0, b: 0, side: 512, cells: [AROUND], table } as unknown as Piece;
  };

test("houses beside and behind the camera and those whose block stands are not sent, and none in view is missed", () => {
  const town = homes(new THREE.BoxGeometry()),
    camera = new THREE.PerspectiveCamera(20, 1, 0.1, 5000);
  camera.position.set(256, 70, -256);
  camera.lookAt(456, 70, -256);
  camera.updateMatrixWorld();
  const sent = (hid: (x: number, y: number) => boolean): number[] => {
      town.list([piece()], 256, 256, 1e-4, camera, { old: () => false, hid });
      return Array.from({ length: town.shape.instanceCount }, (_, k) => town.shape.getAttribute("spot").getX(k));
    },
    all = sent(() => false);
  assert.ok(all.length < AROUND);
  assert.ok(!all.includes(56), "the house right behind him");
  assert.ok(all.filter((x) => x > 430).length >= 1);
  assert.equal(sent((x) => x > 430).filter((x) => x > 430).length, 0);
});
