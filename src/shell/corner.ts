import * as THREE from "three";
import { ask, me, uni } from "../core/core";
import { world } from "../core/world";
import type { Terrain } from "../city/terrain";
import type { far } from "../far";
import type { player } from "../player/player";
import {
  type Built,
  buildTiles,
  cfg,
  countOf,
  type Furniture,
  applyPlace,
  kit,
  loadCatalogue,
  type Row,
  settle,
} from "./corner-build.ts";

type Walk = Pick<ReturnType<typeof player>, "put" | "turn">;
type Game = [walker: Walk, furnishing: Promise<Furniture>, opened: () => Promise<void>];

const faceCamera = (walker: Walk, row: Row) => {
  const [rx, ry] = cfg.rows[row],
    x = cfg.origin[0] + rx + cfg.view.at[0],
    y = cfg.origin[1] + ry + cfg.view.at[1];
  walker.put(x, y, { lift: 0, tilt: cfg.view.tilt });
  walker.turn(cfg.view.look);
};

const makeButton = (go: (row: Row) => void, current: () => Row) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Old / New";
  button.setAttribute("aria-label", "Switch between the old and new corner");
  button.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:50;padding:10px 18px;border:0;border-radius:10px;background:#f2f0e8;color:#202522;font:600 14px system-ui;cursor:pointer;box-shadow:0 3px 14px #0007";
  button.onclick = () => go(current() === "new" ? "before" : "new");
  document.body.append(button);
};

const animate = (built: Built) => {
  const time = uni.uT.value,
    night = uni.uNight.value;
  for (const { light, base, day } of built.lights) {
    const power = base * Math.max(night, day);
    light.intensity = power;
    light.visible = power > 0.05;
  }
  for (const material of built.glow) material.emissiveIntensity = 0.15 + night * 2.4;
  for (const flag of built.flags) {
    const position = flag.mesh.geometry.getAttribute("position") as THREE.BufferAttribute,
      array = position.array as Float32Array;
    for (let i = 0; i < position.count; i += 1) {
      const x = flag.base[i * 3],
        y = flag.base[i * 3 + 1],
        share = Math.max(0, x / flag.width),
        wave = Math.sin(x * 3.4 - time * 5.2 + y * 0.9) * 0.2 * share + Math.sin(x * 7.1 - time * 8.4) * 0.055 * share;
      array[i * 3 + 2] = wave;
    }
    position.needsUpdate = true;
    flag.mesh.geometry.computeVertexNormals();
  }
};

const fill = async (built: Built) => {
  const tools = kit(built),
    rows: Record<Row, THREE.Group> = { new: new THREE.Group(), before: new THREE.Group() };
  for (const row of ["new", "before"] as const) {
    const [dx, dy] = cfg.rows[row],
      root = rows[row];
    root.name = `Corner ${row}`;
    root.position.set(cfg.origin[0] + dx, cfg.field.level, -(cfg.origin[1] + dy));
    built.scene.add(root);
    for (const place of row === "new" ? cfg.placements : cfg.before) await applyPlace(built, tools, root, place, row);
    await settle(built, tools, root);
  }
  return rows;
};

const groundField = (scene: THREE.Scene, land: Terrain, within: (x: number, y: number) => boolean) => {
  const { x: fx, y: fy, width, height, level } = cfg.field,
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ color: "#3c3e40", roughness: 0.95 }),
    );
  floor.name = "Corner field";
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(fx, level - 0.14, -fy);
  floor.receiveShadow = true;
  scene.add(floor);
  const heightOf = land.height,
    wetOf = land.wet,
    solidOf = land.solid;
  land.height = (x, y) => (within(x, y) ? level : (heightOf(x, y) ?? level));
  land.wet = (x, y) => (within(x, y) ? null : wetOf(x, y));
  land.solid = (x, y) => !within(x, y) && solidOf(x, y);
};

export const corner = (scene: THREE.Scene, land: Terrain, outskirts: ReturnType<typeof far>, game: () => Game) => {
  const before = { ...me };
  addEventListener("pagehide", () => Object.assign(me, before), { capture: true, once: true });
  const [rx, ry] = cfg.rows.new;
  Object.assign(me, {
    x: cfg.origin[0] + rx + cfg.view.at[0],
    y: cfg.origin[1] + ry + cfg.view.at[1],
    look: cfg.view.look,
    tilt: cfg.view.tilt,
    lift: 0,
    indoors: null,
  });
  world.set({
    game: "none",
    ride: "walk",
    ...(ask.has("hour") ? {} : { hour: 13 }),
    ...(ask.has("month") ? {} : { month: 10 }),
  });
  const { x: fx, y: fy, width, height } = cfg.field,
    within = (x: number, y: number) => Math.abs(x - fx) <= width / 2 && Math.abs(y - fy) <= height / 2;
  groundField(scene, land, within);
  void outskirts
    .then((landscape) => {
      landscape.group.removeFromParent();
      const ready = landscape.there;
      landscape.there = (x, y) => within(x, y) || ready(x, y);
    })
    .catch((error: unknown) => console.error("Corner terrain failed", error));
  setTimeout(() => {
    const [walker, furnishing, opened] = game(),
      host = window as Window & { lab?: Record<string, unknown> },
      lab = (host.lab ??= {}),
      seed = Number(ask.get("seed") ?? 1) || 1;
    void (async () => {
      const [stock, catalogue, tiles] = await Promise.all([
        furnishing.catch(() => null),
        loadCatalogue(),
        buildTiles(),
      ]);
      const built: Built = {
        tiles,
        materials: new Map(),
        catalogue,
        stock,
        lights: [],
        glow: [],
        flags: [],
        seed,
        scene,
        pending: [],
      };
      const rows = await fill(built);
      let current: Row = "new";
      const go = (row: Row) => {
        current = row;
        faceCamera(walker, row);
        document.body.dataset.corner = row;
      };
      makeButton(go, () => current);
      Object.assign(lab, {
        corner: {
          stats: { new: countOf(rows.new), before: countOf(rows.before) },
          go,
          get row() {
            return current;
          },
          models: Boolean(catalogue),
        },
      });
      document.body.dataset.corner = current;
      animate(built);
      const timer = setInterval(() => animate(built), 33);
      addEventListener("pagehide", () => clearInterval(timer), { once: true });
      faceCamera(walker, current);
      await opened();
    })().catch((error: unknown) => console.error("Corner failed", error));
  });
};
