import * as THREE from "three";
import { lots, patch, uni } from "../../core/core";

const ROOM = 400,
  ACROSS = 4,
  DOWN = 2,
  CELL = 256,
  NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
/** Eight splashes of paint: four for walls, with drops that run down, and four for the ground. */
const drawn = (): THREE.CanvasTexture => {
  const sheet = document.createElement("canvas"),
    pen = sheet.getContext("2d") as CanvasRenderingContext2D,
    roll = lots(77);
  Object.assign(sheet, { width: ACROSS * CELL, height: DOWN * CELL });
  pen.fillStyle = "#fff";
  const blob = (x: number, y: number, r: number, rough: number): void => {
    const n = 11 + Math.floor(roll() * 6),
      at = Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2,
          far = r * (1 + rough * (roll() * 2 - 1) * (k % 2 ? 1.5 : 0.5));
        return [x + Math.cos(a) * far, y + Math.sin(a) * far];
      });
    pen.beginPath();
    at.forEach((p, k) => {
      const q = at[(k + 1) % n],
        mx = (p[0] + q[0]) / 2,
        my = (p[1] + q[1]) / 2;
      if (!k) {
        const l = at[n - 1];
        pen.moveTo((l[0] + p[0]) / 2, (l[1] + p[1]) / 2);
      }
      pen.quadraticCurveTo(p[0], p[1], mx, my);
    });
    pen.closePath();
    pen.fill();
  };
  const dot = (x: number, y: number, r: number): void => {
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  };
  for (let k = 0; k < ACROSS * DOWN; k += 1) {
    const x = ((k % ACROSS) + 0.5) * CELL,
      wall = k < ACROSS,
      y = (Math.floor(k / ACROSS) + (wall ? 0.4 : 0.5)) * CELL,
      r = CELL * (0.17 + roll() * 0.04);
    pen.save();
    pen.beginPath();
    pen.rect((k % ACROSS) * CELL + 3, Math.floor(k / ACROSS) * CELL + 3, CELL - 6, CELL - 6);
    pen.clip();
    blob(x, y, r, 0.3);
    for (let q = 0; q < 9; q += 1) {
      const a = roll() * Math.PI * 2,
        far = r * (1.25 + roll() * 0.95),
        size = r * (0.06 + roll() * 0.17);
      dot(x + Math.cos(a) * far, y + Math.sin(a) * far, size);
      if (roll() < 0.55) {
        pen.lineWidth = size * 1.1;
        pen.strokeStyle = "#fff";
        pen.lineCap = "round";
        pen.beginPath();
        pen.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
        pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
        pen.stroke();
      }
    }
    if (wall)
      for (let q = 0; q < 4; q += 1) {
        const dx = r * (roll() * 1.5 - 0.75),
          long = r * (1.1 + roll() * 1.5),
          wide = r * (0.1 + roll() * 0.08);
        pen.lineWidth = wide;
        pen.strokeStyle = "#fff";
        pen.lineCap = "round";
        pen.beginPath();
        pen.moveTo(x + dx, y + r * 0.3);
        pen.lineTo(x + dx, y + long);
        pen.stroke();
        dot(x + dx, y + long, wide * 0.85);
      }
    pen.restore();
  }
  const t = new THREE.CanvasTexture(sheet);
  t.anisotropy = 8;
  return t;
};
export interface Mover {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
}
const X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  at = new THREE.Vector3(),
  big = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  m = new THREE.Matrix4(),
  base = new THREE.Matrix4(),
  tint = new THREE.Color();
const seated = ({ x, y, z, dx, dy }: Mover, to: THREE.Matrix4): THREE.Matrix4 =>
  to.makeBasis(X.set(dx, 0, -dy), Y.set(0, 1, 0), Z.set(dy, 0, dx)).setPosition(x, z, -y);
/** Paint on walls, ground, trees and cars. The oldest splash goes when there is no more room. */
export const splats = (scene: THREE.Scene, tones: readonly number[]) => {
  const map = drawn(),
    roll = lots(5),
    rides = new Map<number, { ride: Mover; local: THREE.Matrix4 }>();
  const paint = (key: string) =>
    patch(
      new THREE.MeshStandardMaterial({
        roughness: 0.32,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      }),
      key,
      "attribute vec2 splat; varying vec2 vSplat;",
      `vSplat = (vec2(uv.x, uv.y) + vec2(mod(splat.x, ${ACROSS}.0), ${DOWN - 1}.0 - floor(splat.x / ${ACROSS}.0))) / vec2(${ACROSS}.0, ${DOWN}.0); transformed *= 0.4 + 0.6 * smoothstep(0.0, 0.1, uT - splat.y);`,
      "uniform sampler2D uSplat; varying vec2 vSplat;",
      {
        color_fragment: "if (texture2D(uSplat, vSplat).a < 0.5) discard; ploughed = 1.0;",
        emissivemap_fragment: "totalEmissiveRadiance += diffuseColor.rgb * 0.05;",
      },
      { uSplat: { value: map } },
    );
  const many = (g: THREE.BufferGeometry, room: number, name: string) => {
    const mesh = new THREE.InstancedMesh(g, paint(name), room),
      own = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("splat", own);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, tint.set(0xffffff));
    Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false, receiveShadow: true });
    scene.add(mesh);
    return { mesh, own };
  };
  const flat = many(new THREE.PlaneGeometry(1, 1), ROOM, "paint-splats"),
    worn = many(new THREE.CylinderGeometry(0.19, 0.2, 0.36, 10, 3, true, -0.85, 1.7), 24, "paint-coats");
  let next = 0,
    all = 0;
  const put = (one: typeof flat, k: number, place: THREE.Matrix4, tone: number, cell: number, born: number): void => {
    one.mesh.setMatrixAt(k, place);
    one.mesh.setColorAt(k, tint.set(tone));
    one.own.setXY(k, cell, born);
    one.mesh.instanceMatrix.needsUpdate = one.own.needsUpdate = true;
    if (one.mesh.instanceColor) one.mesh.instanceColor.needsUpdate = true;
  };
  return {
    all: [flat.mesh, worn.mesh],
    shown: () => all,
    /** A splash on a surface, with its normal in the scene's axes; one on a car drives on with it. */
    lands: (
      x: number,
      y: number,
      z: number,
      [nx, ny, nz]: readonly [number, number, number],
      team: number,
      size: number,
      ride?: Mover,
    ): void => {
      const wall = Math.abs(ny) < 0.6;
      Z.set(nx, ny, nz).normalize();
      X.set(0, 1, 0);
      if (!wall) X.set(1, 0, 0);
      X.cross(Z).normalize();
      Y.copy(Z).cross(X);
      turn
        .setFromRotationMatrix(m.makeBasis(X, Y, Z))
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            wall ? (roll() - 0.5) * 0.5 : roll() * Math.PI * 2,
          ),
        );
      m.compose(
        at.set(x, z, -y).addScaledVector(Z, 0.02 + roll() * 0.012),
        turn,
        big.setScalar(size * (0.8 + roll() * 0.55)),
      );
      const k = next;
      next = (next + 1) % ROOM;
      all += 1;
      if (ride) rides.set(k, { ride, local: seated(ride, base).clone().invert().multiply(m) });
      else rides.delete(k);
      put(flat, k, m, tones[team], (wall ? 0 : ACROSS) + Math.floor(roll() * ACROSS), uni.uT.value);
      flat.mesh.count = Math.min(ROOM, Math.max(flat.mesh.count, k + 1));
      flat.mesh.visible = true;
    },
    /** Paint on the coats of whoever was hit. */
    wears: (rows: readonly { place: THREE.Matrix4; team: number; cell: number; since: number }[]): void => {
      rows.slice(0, 24).forEach(({ place, team, cell, since }, k) => put(worn, k, place, tones[team], cell, since));
      worn.mesh.count = Math.min(24, rows.length);
      worn.mesh.visible = rows.length > 0;
    },
    drive: (there: (ride: Mover) => boolean): void => {
      for (const [k, { ride, local }] of rides) {
        const on = there(ride);
        flat.mesh.setMatrixAt(k, on ? seated(ride, base).multiply(local) : NOTHING);
        if (!on) rides.delete(k);
        flat.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    map,
    stow: (): void => {
      for (const { mesh } of [flat, worn]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      }
      map.dispose();
    },
  };
};
