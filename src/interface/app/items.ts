import { createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { grassFieldCover } from "../../base/contracts/surfaces.ts";
import tags from "../../base/contracts/tags.json" with { type: "json" };
import { tagged } from "../../base/contracts/tags.ts";
import { me, uni } from "../../base/core/core.ts";
import { tall } from "../../base/core/solids.ts";
import { world } from "../../base/core/world.ts";
import type { Terrain } from "../../place/ground/city-blocks/terrain.ts";
import type { far } from "../../place/nature/distance/index.ts";
import type { furniture } from "../../place/street/furniture/index.ts";
import { kindLight } from "../../place/street/furniture/lamps.ts";
import type { player } from "../../play/player/player.ts";
import data from "./items.json" with { type: "json" };
import { looseGas } from "./items-buildings.ts";
import { catalog } from "./items-catalog.ts";
import { gallery } from "./items-draw.ts";
import { floors } from "./items-floors.ts";
import { labels } from "./items-labels.ts";
import { type Exhibit, type ItemRow, layout, nearestView, type Place } from "./items-layout.ts";
import { galleryLights } from "./items-lights.ts";
import { forPeople } from "./items-names.ts";
import { ItemsPanel } from "./items-panel.tsx";
import { FRONT_EAST, gather } from "./items-source.ts";
import { sources } from "./items-sources.ts";
import { usedIn } from "./items-used.ts";

const { field, label, spacing } = data;

type Furniture = Awaited<ReturnType<typeof furniture>>;
type Walk = Pick<ReturnType<typeof player>, "put" | "turn">;
type Game = [walker: Walk, furnishing: Promise<Furniture>, opened: () => Promise<void>];

const north = Math.PI / 2;
const wordRows = (stock: Furniture) => {
  const words = new Map<number, string[]>();
  for (const rows of Object.values(stock.list.rows))
    for (const [kind, , , , , , , ...text] of rows) if (text.length && !words.has(kind)) words.set(kind, text);
  return words;
};

const furnitureOf = (stock: Furniture, words: Map<number, string[]>): Exhibit[] => {
  return catalog(stock.list.kinds, words)
    .filter(({ kind }) => !looseGas(kind))
    .map(({ index, kind, title }): Exhibit => {
      const scale = Math.max(...(kind.size ?? [1])),
        parts = kind.looks.flatMap((look) => look.parts);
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
      return {
        id: String(index),
        name: title,
        kind: kind.name,
        source: "furniture",
        radius,
        height,
        ...(kindLight(kind) && { light: kindLight(kind) ?? undefined }),
      };
    });
};

const ground = (scene: THREE.Scene, land: Terrain) => {
  const { height, wet, solid, roof } = land;
  let half = field.side / 2;
  const within = (x: number, y: number) => Math.max(Math.abs(x - field.x), Math.abs(y - field.y)) <= half;
  land.height = (x, y) => (within(x, y) ? field.height : height(x, y));
  land.wet = (x, y) => (within(x, y) ? null : wet(x, y));
  land.solid = (x, y) => !within(x, y) && solid(x, y);
  land.roof = (x, y, up = me.lift) =>
    within(x, y) ? Math.max(0, tall.top(x, y, field.height + up) - field.height) : roof(x, y, up);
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

const panel = (
  rows: ItemRow[],
  visit: (place: Place) => void,
  notes: readonly string[],
  used: ReturnType<typeof usedIn>,
) => {
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node),
    draw = (selected?: Place) =>
      root.render(createElement(ItemsPanel, { rows, visit, notes, used, selectedId: selected?.id }));
  draw();
  return draw;
};

export const items = (scene: THREE.Scene, land: Terrain, outskirts: ReturnType<typeof far>, game: () => Game) => {
  const before = { ...me };
  addEventListener("pagehide", () => Object.assign(me, before), { capture: true, once: true });
  Object.assign(me, {
    x: field.x,
    y: field.y,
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
          furnitureSource = {
            name: "furniture",
            front: FRONT_EAST,
            list: async () => furnitureOf(stock, words),
            make: async (id: string) => stock.make(Number(id), words.get(Number(id))),
          },
          all = [furnitureSource, ...sources],
          gathered = await gather(all),
          exhibits = gathered.exhibits.map((exhibit) => ({ ...tagged(exhibit, tags), name: forPeople(exhibit.name) })),
          rows = layout(exhibits, field),
          places = rows.flatMap((row) => row.places),
          notes = gathered.failed.map((name) => `${name} could not be shown`),
          byName = new Map(all.map((source) => [source.name, source])),
          used = usedIn(stock.list.kinds, stock.list.rows);
        plot.extend(places);
        void floors(scene, rows);
        const plaques = labels(scene, rows);
        let draw = (_selected?: Place) => {},
          scan = () => {},
          picked = "";
        const show = gallery({ scene, rows, byName, notes, plaques, update: () => draw() });
        const glowLights = galleryLights(scene, places, show.lit);
        scan = show.scan;
        const visit = (place: Place) => {
          const { viewX, viewY, viewTilt, turn } = place;
          show.choose(place);
          walker.put(viewX, viewY, { lift: 0, tilt: viewTilt });
          walker.turn(north + turn * (Math.PI / 2));
          scan();
        };
        Object.assign(lab, { items: places, stuff: stock, loaded: () => show.loaded() });
        draw = panel(rows, visit, notes, used);
        setInterval(() => {
          show.eye(me.x, me.y);
          plaques.look(me.x, me.y);
          scan();
          glowLights();
          const near = nearestView(places, me.x, me.y);
          const close =
            near && Math.hypot(near.viewX - me.x, near.viewY - me.y) <= spacing.viewGap + 2 ? near : undefined;
          if (close && close.id !== picked) {
            picked = close.id;
            show.choose(close);
            draw(close);
          }
        }, 16);
        const collisions = (): void => {
          show.eye(me.x, me.y);
          show.solidFrame();
          requestAnimationFrame(collisions);
        };
        requestAnimationFrame(collisions);
        await opened();
      })
      .catch((error: unknown) => console.error("Item gallery failed", error));
  });
};
