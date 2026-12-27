import * as THREE from "three";
import { type Blueprint, heightOf } from "./blueprint.ts";
import { nextOf } from "./timetable.ts";

type Hall = Pick<Blueprint, "levels" | "departures">;
const WIDE = 1024,
  TALL = 512,
  ROWS = 6,
  LINE = '"Noto Sans", system-ui, sans-serif',
  BOARD = "#14171a",
  TEXT = "#f4efe2",
  AMBER = "#f2b84b",
  FAINT = "#a9a79f";
/** The boards that say what leaves next. They are painted anew only when something has left. */
export const departures = (h: Hall) => {
  if (!h.departures.length) return null;
  const group = new THREE.Group(),
    all = h.departures.map((b) => {
      const c = document.createElement("canvas"),
        g = c.getContext("2d");
      if (!g) throw new Error("no canvas for the departures");
      Object.assign(c, { width: WIDE, height: TALL });
      const map = new THREE.CanvasTexture(c),
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(b.wide, (b.wide * TALL) / WIDE),
          new THREE.MeshBasicMaterial({ map }),
        ),
        a = (b.turn * Math.PI) / 180,
        back = new THREE.Mesh(
          new THREE.BoxGeometry(b.wide + 0.12, (b.wide * TALL) / WIDE + 0.12, 0.1),
          new THREE.MeshBasicMaterial({ color: BOARD }),
        );
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      m.position.set(b.at[0] + 0.07 * Math.cos(a), heightOf(h, b.level) + b.up, -(b.at[1] + 0.07 * Math.sin(a)));
      back.position.set(b.at[0], heightOf(h, b.level) + b.up, -b.at[1]);
      m.rotation.y = back.rotation.y = a + Math.PI / 2;
      group.add(back, m);
      return { b, g, map, told: "" };
    });
  const paint = ({ b, g, map }: (typeof all)[number], rows: Hall["departures"][number]["rows"]): void => {
    const at = (
      text: string,
      x: number,
      y: number,
      size: number,
      tone: string,
      weight = 400,
      align: CanvasTextAlign = "left",
      most?: number,
    ): void => {
      g.font = `${weight} ${size}px ${LINE}`;
      g.fillStyle = tone;
      g.textAlign = align;
      g.fillText(text, x, y, most);
    };
    g.fillStyle = BOARD;
    g.fillRect(0, 0, WIDE, TALL);
    at(b.title.en, 40, 62, 42, TEXT, 600);
    at(b.title.fr, WIDE - 40, 62, 38, FAINT, 400, "right");
    g.fillStyle = FAINT;
    g.fillRect(40, 84, WIDE - 80, 2);
    at(`${b.column.en} / ${b.column.fr}`, WIDE - 40, 116, 22, FAINT, 400, "right");
    rows.forEach((r, k) => {
      const y = 164 + k * 62;
      at(r.time, 40, y, 44, AMBER, 600);
      at(r.to, 210, y, 44, TEXT, 400, "left", 620);
      at(r.by, WIDE - 40, y, 44, TEXT, 600, "right");
    });
    map.needsUpdate = true;
  };
  return {
    group,
    step: (hour: number): void => {
      for (const one of all) {
        const rows = nextOf(one.b.rows, hour, ROWS),
          told = rows[0]?.time ?? "-";
        if (told === one.told) continue;
        one.told = told;
        paint(one, rows);
      }
    },
    drop: (): void => {
      for (const one of all) one.map.dispose();
    },
  };
};
