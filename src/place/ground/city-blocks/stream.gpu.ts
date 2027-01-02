import * as THREE from "three";
import { expect, test } from "vitest";
import { cdp } from "vitest/browser";
import { gate } from "./stream.ts";

const sweep = (): Promise<unknown> =>
  (cdp() as unknown as { send: (name: string) => Promise<unknown> }).send("HeapProfiler.collectGarbage");

test("houses taken down are forgotten, though they were shown as one group", async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    doors = gate({} as THREE.WebGLRenderer, scene, camera, false, () => "open"),
    visit = (): WeakRef<THREE.Group> => {
      const group = doors.together(new THREE.Group());
      scene.add(group);
      group.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
      scene.remove(group);
      doors.step(16);
      return new WeakRef(group);
    },
    visits = Array.from({ length: 20 }, visit);
  await new Promise((done) => {
    setTimeout(done, 50);
  });
  doors.step(16);
  await sweep();
  expect(visits.filter((one) => one.deref()).length).toBe(0);
});
