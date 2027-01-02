import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { carve, fill } from "../base/contracts/cuts.ts";
import { holder } from "../base/core/placeholder-texture.ts";
import { now } from "../base/drawing/shader-nodes/frame-uniforms.ts";
import { planOf } from "../place/buildings/interiors/blueprint.ts";
import { opening } from "../place/buildings/interiors/door-side.ts";
import { lanes } from "../place/buildings/interiors/doorway-lanes.ts";
import { HALLS } from "../place/buildings/interiors/halls.ts";
import { dresser } from "../place/rendering/material-assignment.ts";

test("landmark wood, stone and glass leave the entrance open even when a plain material was cached first", async () => {
  const noise = holder(127, 127, 127, 255),
    dress = dresser({ noise, land: null, night: now.night }),
    geometry = new THREE.PlaneGeometry(2, 2),
    mesh = new THREE.Mesh(geometry, new THREE.MeshBasicNodeMaterial());
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  for (const name of ["painted_wood", "sandstone_smooth", "sandstone_rough", "glass_window", "room"]) {
    const plain = new THREE.MeshStandardMaterial({ name }),
      landmark = plain.clone();
    landmark.userData.dressed = true;
    const before = dress(plain, mesh, false),
      after = dress(landmark, mesh, false);
    expect(before?.maskNode, name).toBeFalsy();
    expect(after?.maskNode, name).toBeTruthy();
    expect(dress(landmark, mesh, true)?.maskNode).toBe(after?.maskNode);
    mesh.material.maskNode = after!.maskNode;
    plain.dispose();
    landmark.dispose();
  }
  const renderer = new THREE.WebGPURenderer(),
    size = 64,
    target = new THREE.RenderTarget(size, size),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10),
    scene = new THREE.Scene();
  scene.add(mesh);
  try {
    await renderer.init();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0);
    for (const h of HALLS) {
      const gates = lanes(planOf(h)).all;
      for (const l of gates) carve(l, opening(l, 0));
      try {
        for (const l of gates) {
          const {
            at: [x, y],
            out: [u, v],
            low,
            half,
            head,
          } = opening(l, 0);
          mesh.position.set(x, low + l.high / 2, -y);
          mesh.rotation.y = Math.atan2(u, -v);
          mesh.scale.set(half * 1.25, l.high * 0.625, 1);
          camera.position.set(x + u * 5, mesh.position.y, -y - v * 5);
          camera.lookAt(mesh.position);
          camera.zoom = 1;
          camera.left = -mesh.scale.x;
          camera.right = mesh.scale.x;
          camera.top = mesh.scale.y;
          camera.bottom = -mesh.scale.y;
          camera.updateProjectionMatrix();
          renderer.render(scene, camera);
          const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size),
            wall = (i: number, j: number) => pixels[4 * (i + size * j)] > 0;
          expect(wall(32, 32), h.id).toBe(false);
          expect(wall(60, 32), h.id).toBe(true);
          expect(wall(55, 10), h.id).toBe(head === "pointed");
        }
      } finally {
        for (const l of gates) fill(l);
      }
    }
  } finally {
    noise.dispose();
    mesh.material.dispose();
    geometry.dispose();
    target.dispose();
    await renderer.dispose();
  }
});
