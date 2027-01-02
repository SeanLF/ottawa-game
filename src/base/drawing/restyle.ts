import type * as THREE from "three";
import { cityOf, clockFor, openingStyle, type Scene, SOLAR, shows } from "../city-styles/city.ts";
import { me, uni } from "../core/runtime-globals.ts";
import { world } from "../core/world-settings.ts";
import { drifted, edgeSide, end, front, mayStart, warmLimit } from "./wave.ts";

type Settings = Parameters<Parameters<typeof world.on>[0]>[0];
type Extras = { readonly [K in Scene]?: { readonly now: { readonly group: THREE.Object3D } | null } };
interface Spring {
  at: number | null;
  readonly lift: number;
  readonly solar: boolean;
  readonly until: number;
  readonly root: () => THREE.Object3D | null;
  readonly begin: () => void;
}

export const restyling = ({
  scene,
  camera,
  extras,
  admitted,
  covered,
}: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  extras: Extras;
  admitted: (root: THREE.Object3D) => boolean;
  covered: () => boolean;
}) => {
  let spring: Spring | null = null;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const rootOf = (extra: Scene | null | undefined): (() => THREE.Object3D | null) =>
    extra ? () => extras[extra]?.now?.group ?? null : () => scene;

  const changed = (now: Settings, old: Settings): void => {
    if (now.style === old.style) return;
    const city = cityOf(now.style),
      dream = Number(city.streets === SOLAR),
      was = Number(cityOf(old.style).streets === SOLAR),
      clocked = clockFor(now, old);
    if (spring?.solar) uni.uWave.value.set(me.x, me.y, end, was);
    me.dream = was;
    uni.uNeonEnds.value.set(Number(shows(old.style, "neon")), Number(shows(now.style, "neon")));
    uni.uOld.value.y = Number(shows(old.style, "old"));
    uni.uOld.value.z = Number(shows(now.style, "old"));
    const begin = (): void => {
      if (spring !== next) return;
      const edge = uni.uFront.value;
      if (next.solar) uni.uWave.value.set(edge.x, edge.y, 0, dream);
      me.dream = dream;
      edge.z = 0;
      edge.w = reduce.matches ? -1 : 1;
      next.at = performance.now();
      if (clocked)
        queueMicrotask(() => {
          if (world.get().style === now.style) world.set(clocked);
        });
    };
    const next: Spring = {
      at: null,
      lift: me.lift,
      solar: dream !== was,
      until: performance.now() + warmLimit,
      root: rootOf(city.scene),
      begin,
    };
    spring = next;
    uni.uFront.value.set(me.x, me.y, -1, -1);
    if (covered()) begin();
  };

  const waits = (held: Spring, now: number): void => {
    const root = held.root();
    if (mayStart(root !== null && (root === scene || admitted(root)), now, held.until)) held.begin();
  };

  const rolls = (held: Spring, since: number, now: number): void => {
    const edge = uni.uFront.value;
    edge.z = front((now - since) / 1000, held.lift);
    if (held.solar) uni.uWave.value.z = edge.z;
    edge.w = edgeSide(edge.z, end, reduce.matches, camera.far * 2 + Math.hypot(me.x - edge.x, me.y - edge.y));
    if (edge.w === 0) spring = null;
  };

  const drifts = (dt: number, clock: number): void => {
    const wave = uni.uWave.value;
    wave.z = drifted(wave.z, dt, Boolean(me.dream) || clock > 0.1);
    if (!me.dream && wave.w === 1) wave.z = 0;
  };

  world.set({ style: openingStyle(me.dream, world.get().style) });
  world.on(changed);
  if (!me.dream) uni.uWave.value.set(me.x, me.y, 0, 1);
  return {
    wave: (dt: number, clock: number, now: number): void => {
      if (spring?.at === null) waits(spring, now);
      else if (spring && clock > 0.1) rolls(spring, spring.at, now);
      else drifts(dt, clock);
    },
  };
};
