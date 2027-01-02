import * as THREE from "three";
import { oneDrawing } from "../../base/drawing/free-after-upload.ts";
import data from "./items.json" with { type: "json" };
import type { ItemRow, Place } from "./layout.ts";

const { field, label, sign, spacing } = data;

type Skin = Pick<typeof label, "pixels" | "padding" | "font" | "ink" | "paper" | "lean">;
export interface Label {
  id: string;
  text: string;
  x: number;
  y: number;
  lift: number;
  tall: number;
  widest: number;
  reach: number;
  closest: number;
  skin: Skin;
}

const ofPlace = (place: Place): Label => {
  const away = Math.hypot(place.labelX - place.viewX, place.labelY - place.viewY) / (1 - spacing.labelGap);
  return {
    id: place.id,
    text: place.name,
    x: place.labelX,
    y: place.labelY,
    lift: 0.05,
    tall: label.tall * away,
    widest: 2 * away * spacing.labelGap,
    reach: label.reach * away,
    closest: 0,
    skin: label,
  };
};
export const labelsOf = (rows: readonly ItemRow[]): Label[] =>
  rows.flatMap((row) => [
    {
      id: `sign:${row.name}`,
      text: row.name,
      x: row.sign.x,
      y: row.sign.y,
      lift: sign.lift,
      tall: sign.tall,
      widest: Infinity,
      reach: sign.reach,
      closest: sign.closest,
      skin: sign,
    },
    ...row.places.map(ofPlace),
  ]);

const BOARD = new THREE.PlaneGeometry().translate(0, 0.5, 0);
const drawn = ({ text, skin, tall, widest, x, y, lift }: Label): THREE.Mesh => {
  const canvas = document.createElement("canvas"),
    ink = canvas.getContext("2d")!,
    high = skin.pixels;
  ink.font = skin.font;
  canvas.width = Math.ceil(ink.measureText(text).width) + 2 * skin.padding;
  canvas.height = high;
  ink.fillStyle = skin.paper;
  ink.roundRect(0, 0, canvas.width, high, high * 0.22);
  ink.fill();
  Object.assign(ink, { font: skin.font, fillStyle: skin.ink, textAlign: "center", textBaseline: "middle" });
  ink.fillText(text, canvas.width / 2, high * 0.53);
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(BOARD, new THREE.MeshBasicMaterial({ map, transparent: true })),
    wide = (tall * canvas.width) / high,
    fit = Math.min(1, widest / wide);
  board.name = text;
  board.rotation.order = "YXZ";
  board.rotation.x = -skin.lean;
  board.scale.set(wide * fit, tall * fit, 1);
  board.position.set(x, field.height + lift, -y);
  return board;
};

export const labels = (scene: THREE.Scene, rows: readonly ItemRow[]) => {
  const all = labelsOf(rows),
    ready = new Set<string>(),
    made = new Map<string, THREE.Mesh>(),
    group = new THREE.Group();
  group.name = "Item gallery labels";
  scene.add(group);
  return {
    show: (id: string): unknown => ready.add(id),
    drop: (id: string): void => {
      ready.delete(id);
      made.get(id)?.removeFromParent();
    },
    look: (x: number, y: number): void => {
      for (const one of all) {
        const away = Math.hypot(one.x - x, one.y - y),
          near = ready.has(one.id) && away < one.reach && away >= one.closest;
        let board = made.get(one.id);
        if (near && !board) {
          board = drawn(one);
          made.set(one.id, board);
          group.add(board);
        }
        if (!board) continue;
        board.visible = near;
        board.rotation.y = Math.atan2(x - one.x, one.y - y);
      }
    },
  };
};
