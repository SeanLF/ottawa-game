import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { tinted } from "../rides/parts";
import type { Flyer } from "./flight.ts";
import { aloft, eased, flying, slope, solid } from "./parts";
import { STICK } from "./stick.ts";

const ASH = 0x9a6a3c,
  KNOT = 0x7d5230,
  STRAW = [0xc9a14e, 0xb88d3c, 0xd8b465, 0xa67c34],
  BRASS = 0xb98a35,
  CORD = 0x6b2f25,
  BUNDLE = 120,
  FAST = 30;
const besom = (): THREE.BufferGeometry[] => {
  const line = new THREE.CatmullRomCurve3(
      [
        [-0.62, -0.012, 0],
        [-0.2, 0.004, 0.004],
        [0.2, -0.004, -0.004],
        [0.62, 0.012, 0.006],
        [0.98, 0.05, 0],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    ),
    wood = [
      tinted(new THREE.TubeGeometry(line, 40, 0.017, 10), ASH),
      tinted(new THREE.SphereGeometry(0.019, 12, 8).translate(0.98, 0.05, 0), KNOT),
      ...[
        [-0.05, 0.5],
        [0.31, 2.4],
        [0.7, 4],
      ].map(([x, a]) =>
        tinted(
          new THREE.SphereGeometry(0.011, 8, 6)
            .scale(1.6, 1, 1)
            .translate(x, Math.cos(a) * 0.014 + 0.005, Math.sin(a) * 0.014),
          KNOT,
        ),
      ),
    ];
  const straw = Array.from({ length: BUNDLE }, (_, k) => {
    const r = Math.sqrt((k + 0.5) / BUNDLE),
      a = k * 2.39996,
      y = Math.cos(a) * r,
      z = Math.sin(a) * r,
      long = 0.56 + 0.1 * Math.sin(k * 12.9898),
      at = (x: number, wide: number) => new THREE.Vector3(x, y * wide - 0.012, z * wide),
      way = new THREE.CatmullRomCurve3([
        at(-0.42, 0.026),
        at(-0.52, 0.034),
        at(-0.68, 0.088),
        at(-0.52 - long, 0.062 + 0.02 * Math.sin(k * 7.1)),
      ]);
    return tinted(new THREE.TubeGeometry(way, 7, 0.0055, 4), STRAW[k % STRAW.length]);
  });
  const rings = [
    [-0.45, 0.034, BRASS],
    [-0.5, 0.037, CORD],
    [-0.515, 0.039, CORD],
    [-0.53, 0.042, CORD],
  ].map(([x, r, tone]) =>
    tinted(new THREE.TorusGeometry(r, 0.0065, 8, 24).rotateY(Math.PI / 2).translate(x, -0.012, 0), tone),
  );
  return [mergeGeometries([...wood, ...straw]), mergeGeometries(rings)];
};
/** A besom of ash and straw; he sits astride and leans down to it when he hurries. */
export const broom = async (scene: THREE.Scene, row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 },
    { me, acts } = await flying(floor),
    all = new THREE.Group(),
    body = new THREE.Group(),
    stick = new THREE.Group(),
    last = acts.broom[1] - 1.001,
    [wood, rings] = besom();
  me.whole.position.y = -STICK;
  stick.add(solid(wood, floor, { roughness: 0.8 }), solid(rings, floor, { roughness: 0.4, metalness: 0.5 }));
  body.add(me.whole, stick);
  all.add(body);
  all.name = "broom";
  all.visible = false;
  scene.add(all);
  let low = 0,
    tip = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    const t = uni.uT.value;
    low += (Math.min(1, Math.max(0, p.ahead) / FAST) - low) * eased(3, dt);
    tip += (slope(p, 7) * 0.9 + 0.07 * (1 - low) - tip) * eased(5, dt);
    floor.value = p.under(p.x, p.y);
    aloft(
      all,
      p,
      tip + Math.sin(t * 1.3) * 0.02,
      p.lean + Math.sin(t * 0.9) * 0.03,
      STICK + Math.sin(t * 1.9) * row.hover * (1 - 0.7 * low),
    );
    me.play(acts.broom, low * last);
  };
};
