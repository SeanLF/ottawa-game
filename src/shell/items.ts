import { grassFieldCover } from "../contracts/surfaces.ts";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import type { Terrain } from "../city/terrain";
import { CELL, me, name, uni } from "../core/core";
import { world } from "../core/world";
import { oneDrawing } from "../draw/onecopy";
import type { far } from "../far";
import type { Lent, furniture } from "../furniture";
import { guests, plotOf, SHRUBS } from "../green/shrubs";
import type { player } from "../player/player";
import { type Exhibit, type ItemRow, layout, type Place } from "./items-layout";
import { ItemsPanel } from "./items-panel";
import { field, label, shrubs, spacing } from "./items.json";

type Furniture = Awaited<ReturnType<typeof furniture>>;
type Walk = Pick<ReturnType<typeof player>, "put" | "turn">;
type Game = [walker: Walk, furnishing: Promise<Furniture>, opened: () => Promise<void>];

const south = -Math.PI / 2,
  north = Math.PI / 2;
const wordRows = (stock: Furniture) => {
  const words = new Map<number, string[]>();
  for (const rows of Object.values(stock.list.rows))
    for (const [kind, , , , , , , ...text] of rows) if (text.length && !words.has(kind)) words.set(kind, text);
  return words;
};

const furnitureOf = (stock: Furniture, words: Map<number, string[]>): Exhibit[] => {
  const names = Map.groupBy(stock.list.kinds, (kind) => kind.name),
    used = new Map<string, number>(),
    appearances = Map.groupBy(stock.list.kinds.entries(), ([index, kind]) =>
      JSON.stringify([kind.name, kind.looks, kind.size, kind.tints, kind.wear, words.get(index)]),
    );
  return Array.from(appearances.values(), ([[index, kind]]): Exhibit => {
    const scale = Math.max(...(kind.size ?? [1])),
      parts = kind.looks.flatMap((look) => look.parts),
      [shape = kind.name] = parts[0] ?? [];
    let radius = label.width / 2,
      height = 0;
    for (const [shape, out = 0, side = 0, up = 0] of parts) {
      const box = stock.bounds(shape);
      if (!box) continue;
      const across = Math.max(Math.abs(box.min.x), Math.abs(box.max.x)),
        along = Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
      radius = Math.max(radius, scale * (Math.hypot(out, side) + Math.hypot(across, along)));
      height = Math.max(height, scale * (up + box.max.y));
    }
    for (const [out, side, r] of kind.solid) radius = Math.max(radius, scale * (Math.hypot(out, side) + r));
    const title = names.get(kind.name)!.length === 1 ? kind.name : words.get(index)?.[0] || shape,
      occurrence = (used.get(title) ?? 0) + 1;
    used.set(title, occurrence);
    return {
      id: String(index),
      name: occurrence === 1 ? title : `${title} (${occurrence})`,
      kind: kind.name,
      source: "furniture",
      radius,
      height,
    };
  });
};

const shrubsOf = (): Exhibit[] =>
  SHRUBS.map((kind) => ({
    id: `shrub:${kind}`,
    name: kind === "planter" || kind === "climber" ? `${kind} (shrub)` : kind,
    kind,
    source: "shrub",
    height: shrubs[kind][0],
    radius: Math.max(label.width / 2, shrubs[kind][1]),
  }));

const ground = (scene: THREE.Scene, land: Terrain) => {
  const { height, wet, solid } = land;
  let half = field.side / 2;
  const within = (x: number, y: number) => Math.max(Math.abs(x - field.x), Math.abs(y - field.y)) <= half;
  land.height = (x, y) => (within(x, y) ? field.height : height(x, y));
  land.wet = (x, y) => (within(x, y) ? null : wet(x, y));
  land.solid = (x, y) => !within(x, y) && solid(x, y);
  const grass = new THREE.Color(field.grass),
    snow = new THREE.Color(field.snow),
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(field.side, field.side),
      new THREE.MeshStandardMaterial({ color: grass, roughness: 1 }),
    );
  floor.name = "Item gallery field";
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(field.x, field.height, -field.y);
  floor.receiveShadow = true;
  floor.onBeforeRender = () => floor.material.color.copy(grass).lerp(snow, grassFieldCover(uni.uSeason.value.x));
  scene.add(floor);
  return {
    within,
    extend: (places: readonly Place[]) => {
      for (const { x, y, radius } of places)
        half = Math.max(half, Math.max(Math.abs(x - field.x), Math.abs(y - field.y)) + radius + spacing.aisle);
      floor.scale.setScalar((half * 2) / field.side);
    },
  };
};

const markers = (scene: THREE.Scene, places: readonly Place[]) => {
  const group = new THREE.Group(),
    shape = new THREE.PlaneGeometry(label.width, label.height);
  group.name = "Item gallery labels";
  for (const place of places) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = label.pixels;
    const ink = canvas.getContext("2d")!;
    ink.fillStyle = label.paper;
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.fillStyle = label.ink;
    ink.font = label.font;
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillText(place.name, canvas.width / 2, canvas.height / 2, canvas.width - label.padding);
    const map = oneDrawing(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map }));
    plaque.name = place.name;
    plaque.rotation.x = -label.lean;
    plaque.position.set(place.x, field.height + (label.height * Math.cos(label.lean)) / 2, -place.labelY);
    group.add(plaque);
  }
  scene.add(group);
};

const exhibit = (stock: Furniture, words: Map<number, string[]>, places: readonly Place[]) => {
  const loans: Lent[] = [];
  for (const { id, x, y, source, height, kind } of places) {
    if (source === "shrub") {
      const shrub = kind as (typeof SHRUBS)[number];
      guests.add(plotOf(x, y, [{ kind: shrub, x, y, z: field.height, high: height, wide: shrubs[shrub][1] }]));
    } else {
      const index = Number(id);
      loans.push([index, x, y, south, 0, ...(words.get(index) ?? [])]);
    }
  }
  for (const [cell, things] of Map.groupBy(loans, ([, x, y]) => name(Math.floor(x / CELL), Math.floor(y / CELL))))
    stock.lend(cell, things, [], true);
};

const panel = (rows: ItemRow[], visit: (place: Place) => void) => {
  const node = document.createElement("div");
  document.body.append(node);
  createRoot(node).render(createElement(ItemsPanel, { rows, visit }));
};

export const items = (scene: THREE.Scene, land: Terrain, outskirts: ReturnType<typeof far>, game: () => Game) => {
  const before = { ...me };
  addEventListener("pagehide", () => Object.assign(me, before), { capture: true, once: true });
  Object.assign(me, {
    x: field.x,
    y: field.y - spacing.startBack,
    look: north,
    tilt: spacing.tilt,
    lift: 0,
    indoors: null,
  });
  world.set({ game: "none", ride: "walk" });
  const plot = ground(scene, land);
  void outskirts
    .then((landscape) => {
      landscape.group.removeFromParent();
      const ready = landscape.there;
      landscape.there = (x, y) => plot.within(x, y) || ready(x, y);
    })
    .catch((error: unknown) => console.error("Item gallery terrain failed", error));
  setTimeout(() => {
    const [walker, furnishing, opened] = game(),
      host = window as Window & { lab?: Record<string, unknown> },
      lab = (host.lab ??= {});
    Object.assign(lab, { walker, scene, land });
    void furnishing
      .then(async (stock) => {
        const words = wordRows(stock),
          rows = layout([...furnitureOf(stock, words), ...shrubsOf()], field),
          places = rows.flatMap((row) => row.places);
        plot.extend(places);
        exhibit(stock, words, places);
        markers(scene, places);
        Object.assign(lab, { items: places, stuff: stock });
        const visit = ({ x, viewY, viewTilt }: Place) => {
          walker.put(x, viewY, { lift: 0, tilt: viewTilt });
          walker.turn(north);
        };
        visit(places[0]);
        await opened();
        panel(rows, visit);
      })
      .catch((error: unknown) => console.error("Item gallery failed", error));
  });
};
