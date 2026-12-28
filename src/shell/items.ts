import { grassFieldCover } from "../contracts/surfaces.ts";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import type { Terrain } from "../city/terrain";
import { me, uni } from "../core/core";
import { world } from "../core/world";
import { oneDrawing } from "../draw/onecopy";
import type { far } from "../far";
import type { furniture } from "../furniture";
import type { player } from "../player/player";
import { catalog } from "./items-catalog";
import { kindLight } from "../design/item-kind.ts";
import { type Lit, lamps } from "../furniture/lamps";
import { looseGas } from "./items-buildings.ts";
import { type Exhibit, type ItemRow, layout, type Place } from "./items-layout";
import { forPeople } from "./items-names";
import { gallery } from "./items-draw";
import { FRONT_EAST, gather } from "./items-source";
import { sources } from "./items-sources";
import { usedIn } from "./items-used";
import { ItemsPanel } from "./items-panel";
import { field, label, sign, spacing } from "./items.json";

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
    .map(({ index, kind, title, group }): Exhibit => {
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
      for (const [out, side, r] of kind.solid) radius = Math.max(radius, scale * (Math.hypot(out, side) + r));
      return {
        id: String(index),
        name: title,
        group,
        kind: kind.name,
        source: "furniture",
        radius,
        height,
        ...(kindLight(kind) && { light: kindLight(kind) ?? undefined }),
      };
    });
};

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

const drawingOf = (
  text: string,
  skin: typeof label,
  shape: THREE.PlaneGeometry,
  [x, , z]: [number, number, number],
) => {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = skin.pixels;
  const ink = canvas.getContext("2d")!;
  ink.fillStyle = skin.paper;
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.fillStyle = skin.ink;
  ink.font = skin.font;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - skin.padding);
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map }));
  plaque.name = text;
  plaque.rotation.x = -skin.lean;
  plaque.position.set(x, field.height + (skin.height * Math.cos(skin.lean)) / 2, z);
  plaque.visible = false;
  return plaque;
};

const markers = (scene: THREE.Scene, rows: readonly ItemRow[]) => {
  const group = new THREE.Group(),
    shape = new THREE.PlaneGeometry(label.width, label.height),
    big = new THREE.PlaneGeometry(sign.width, sign.height),
    plaques = new Map<string, THREE.Mesh>();
  group.name = "Item gallery labels";
  for (const row of rows) {
    const signMesh = drawingOf(row.name, sign, big, [row.sign.x, 0, -row.sign.y]);
    group.add(signMesh);
    plaques.set(`sign:${row.name}`, signMesh);
    for (const place of row.places) {
      const plaque = drawingOf(place.name, label, shape, [place.x, 0, -place.labelY]);
      group.add(plaque);
      plaques.set(place.id, plaque);
    }
  }
  scene.add(group);
  return plaques;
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

const galleryLamps = (scene: THREE.Scene, places: readonly Place[]) => {
  const burning = lamps(scene);
  return () => {
    const all = places.flatMap((place): Lit[] => {
      const l = place.light;
      if (!l) return [];
      const at = new Float32Array(16),
        colour = new THREE.Color(l.colour);
      new THREE.Matrix4().makeTranslation(place.x, field.height, -place.y).toArray(at);
      return [
        {
          places: at,
          tones: Float32Array.of(colour.r, colour.g, colour.b, l.strength),
          k: 0,
          far: Math.hypot(place.x - me.x, place.y - me.y),
          high: l.at[2],
        },
      ];
    });
    burning.place(all);
    burning.glow(uni.uNight.value, me.x, me.y);
  };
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
          furnitureSource = {
            name: "furniture",
            front: FRONT_EAST,
            list: async () => furnitureOf(stock, words),
            make: async (id: string) => stock.make(Number(id), words.get(Number(id))),
          },
          all = [furnitureSource, ...sources],
          gathered = await gather(all),
          exhibits = gathered.exhibits.map((exhibit) => ({ ...exhibit, name: forPeople(exhibit.name) })),
          rows = layout(exhibits, field),
          places = rows.flatMap((row) => row.places),
          notes = gathered.failed.map((name) => `${name} could not be shown`),
          byName = new Map(all.map((source) => [source.name, source])),
          used = usedIn(stock.list.kinds, stock.list.rows);
        plot.extend(places);
        const plaques = markers(scene, rows);
        let draw = (_selected?: Place) => {},
          scan = () => {},
          picked = "";
        const glowLights = galleryLamps(scene, places);
        const show = gallery({ scene, rows, byName, notes, plaques, update: () => draw() });
        scan = show.scan;
        const visit = (place: Place) => {
          const { x, viewY, viewTilt } = place;
          show.choose(place);
          walker.put(x, viewY, { lift: 0, tilt: viewTilt });
          walker.turn(north);
          scan();
        };
        Object.assign(lab, { items: places, stuff: stock, loaded: () => show.loaded() });
        draw = panel(rows, visit, notes, used);
        if (places[0]) visit(places[0]);
        setInterval(() => {
          show.eye(me.x, me.y);
          scan();
          glowLights();
          const near = places.reduce<Place | undefined>((best, place) => {
            const far = Math.hypot(place.x - me.x, place.y - me.y);
            return far <= place.radius + spacing.viewGap + 2 &&
              (!best || far < Math.hypot(best.x - me.x, best.y - me.y))
              ? place
              : best;
          }, undefined);
          if (near && near.id !== picked) {
            picked = near.id;
            show.choose(near);
            draw(near);
          }
        }, 16);
        await opened();
      })
      .catch((error: unknown) => console.error("Item gallery failed", error));
  });
};
