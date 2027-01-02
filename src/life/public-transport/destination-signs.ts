import * as THREE from "three";
import { drawnOnce } from "../../base/asset-loading/compressed-textures.ts";

const WIDE = 384,
  TALL = 48,
  ACROSS = 5;
export const DOTS = [176, 22] as const;
export const lines = (route: string, sign: string): string[] =>
  sign
    .split("~")
    .map((s) => s.trim().replace(/\s*\/\s*/g, "/"))
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => `${route}\t${s}`);
export const blinds = (texts: string[]) => {
  const rows = Math.ceil(texts.length / ACROSS),
    canvas = new OffscreenCanvas(ACROSS * WIDE, rows * TALL),
    pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas for the bus signs");
  pen.fillStyle = "#fff";
  pen.textBaseline = "middle";
  texts.forEach((text, k) => {
    const x = (k % ACROSS) * WIDE,
      y = Math.floor(k / ACROSS) * TALL,
      [route, place = ""] = text.split("\t"),
      middle = y + TALL / 2 + 3;
    pen.save();
    pen.beginPath();
    pen.rect(x, y, WIDE, TALL);
    pen.clip();
    pen.font = "700 47px 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
    pen.textAlign = "center";
    pen.fillText(route, x + WIDE * 0.18, middle, WIDE * 0.32);
    pen.font = "600 40px 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
    pen.textAlign = "left";
    pen.fillText(place, x + WIDE * 0.37, middle, WIDE * 0.62);
    pen.restore();
  });
  const map = drawnOnce(canvas, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 4,
  });
  return { map, cells: new THREE.Vector2(ACROSS, rows) };
};
