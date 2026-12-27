import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { floor, hash, instanceIndex, mx_noise_float, smoothstep, texture, uv, varying, vec2 } from "three/tsl";
import type { Look } from "./looks.ts";
import { now } from "./now.ts";

const CELL = 64;
let made: THREE.DataTexture | null = null;
export const clouds = (): THREE.DataTexture => {
  if (made) return made;
  const side = CELL * 2,
    data = new Uint8Array(side * side),
    chance = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
  const noise = (x: number, y: number) => {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b,
      f = u * u * (3 - 2 * u),
      g = v * v * (3 - 2 * v);
    return (
      (chance(a, b) * (1 - f) + chance(a + 1, b) * f) * (1 - g) +
      (chance(a, b + 1) * (1 - f) + chance(a + 1, b + 1) * f) * g
    );
  };
  for (let y = 0; y < side; y += 1)
    for (let x = 0; x < side; x += 1) {
      const u = (((x % CELL) + 0.5) / CELL) * 2 - 1,
        v = (((y % CELL) + 0.5) / CELL) * 2 - 1,
        own = Math.floor(x / CELL) * 17 + Math.floor(y / CELL) * 41,
        billow = (k: number) => 1 - Math.abs(2 * noise(u * k + own, v * k + own * 1.7) - 1);
      const torn = 0.55 * billow(1.7) + 0.3 * billow(3.6) + 0.15 * billow(7.5),
        far = Math.hypot(u, v) + (0.55 - torn) * 0.75;
      data[y * side + x] = Math.round(
        255 * Math.max(0, Math.min(1, (1 - far) * 1.5)) * Math.max(0, Math.min(1, (1 - Math.hypot(u, v)) * 4)),
      );
    }
  made = new THREE.DataTexture(data, side, side, THREE.RedFormat);
  Object.assign(made, {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
  return made;
};
const far = (): Node<"float"> => uv().sub(0.5).mul(2).length();
export const masks: Record<Look["mask"], () => Node<"float">> = {
  soft: () => far().oneMinus().max(0).pow(4),
  pool: () => far().oneMinus().max(0).pow(2),
  dot: () => smoothstep(0.4, 1, far()).oneMinus(),
  ring: () => smoothstep(0.5, 0.8, far()).mul(smoothstep(0.82, 0.98, far()).oneMinus()),
  cloud: () => {
    const pick = varying(floor(hash(instanceIndex).mul(4))),
      cell = vec2(pick.mod(2), floor(pick.div(2)));
    return texture(clouds(), cell.add(uv().mul(0.96).add(0.02)).mul(0.5)).r;
  },
  flame: () => {
    const seed = varying(hash(instanceIndex)),
      at = uv(),
      up = smoothstep(0, 1, at.y),
      sway = now.time
        .mul(10)
        .sub(at.y.mul(Math.PI * 4))
        .add(seed.mul(6.3))
        .sin()
        .mul(up)
        .mul(0.1),
      body = vec2(at.x.add(sway).sub(0.5).mul(2.4), at.y.sub(0.36).mul(1.7)).length().oneMinus(),
      torn = mx_noise_float(vec2(at.x.mul(4).add(seed.mul(57)), at.y.mul(3).sub(now.time.mul(3.5)))).add(0.5);
    const foot = at.y.sub(at.x.sub(0.5).abs().mul(0.5).pow(2).mul(3));
    return smoothstep(0, 0.3, body.sub(torn.mul(up).mul(0.55))).mul(smoothstep(0, 0.16, foot));
  },
};
