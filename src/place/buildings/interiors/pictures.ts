import * as THREE from "three";
import { z } from "zod";
import { lighter } from "../../../base/asset-loading/compressed-textures.ts";
import { wrap } from "../../../base/core/angle-wrap.ts";
import { smaller } from "../../../base/quality/picture-canvas.ts";
import raw from "./art.json" with { type: "json" };
import type { Laid } from "./fittings.ts";

const amount = z.number().positive();
export const { pictures } = z
  .strictObject({
    why: z.string(),
    pictures: z.record(
      z.string(),
      z.strictObject({
        title: z.string().min(1),
        by: z.string().min(1),
        year: amount.int(),
        wide: amount,
        from: z.url(),
      }),
    ),
  })
  .parse(raw);
const OUT = 0.056,
  READS = 9,
  ASIDE = 0.2;
const bare = Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), {
  colorSpace: THREE.SRGBColorSpace,
  needsUpdate: true,
});
export const hung = (things: readonly Laid[], foot: (t: Laid) => number): THREE.Group => {
  const all = new THREE.Group(),
    loader = new THREE.ImageBitmapLoader().setOptions({
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
  for (const t of things) {
    if (!t.picture) continue;
    const high = t.size[1] ?? 3,
      look = new THREE.MeshStandardMaterial({ color: "#6d6354", roughness: 0.75, map: bare }),
      m = new THREE.Mesh(new THREE.PlaneGeometry(t.wide, high), look);
    m.position.set(t.at[0] + Math.cos(t.turn) * OUT, foot(t) + high / 2, -(t.at[1] + Math.sin(t.turn) * OUT));
    m.rotation.y = t.turn + Math.PI / 2;
    all.add(m);
    let gone = false;
    look.addEventListener("dispose", () => {
      gone = true;
    });
    loader
      .loadAsync(`/models/art/${t.picture}.webp`)
      .then((got) => smaller(got, "painting"))
      .then((picture) => {
        if (gone) {
          picture.close();
          return;
        }
        const map = Object.assign(new THREE.Texture(picture), {
          colorSpace: THREE.SRGBColorSpace,
          anisotropy: 8,
          flipY: false,
          needsUpdate: true,
        });
        map.onUpdate = () => {
          picture.close();
          map.onUpdate = null;
        };
        map.addEventListener("dispose", () => picture.close());
        lighter(map);
        look.addEventListener("dispose", () => map.dispose());
        look.map = map;
        look.color.set("#ffffff");
      })
      .catch(() => {
        console.warn("no picture", t.picture);
      });
  }
  return all;
};
export const looked = (things: readonly Laid[], him: { x: number; y: number; look: number }): Laid | null => {
  let best: Laid | null = null,
    least = ASIDE;
  for (const t of things) {
    if (!t.picture) continue;
    const dx = t.at[0] - him.x,
      dy = t.at[1] - him.y,
      far = Math.hypot(dx, dy),
      off = Math.abs(wrap(Math.atan2(dy, dx) - him.look));
    if (far < READS && off < least && dx * Math.cos(t.turn) + dy * Math.sin(t.turn) < 0) {
      best = t;
      least = off;
    }
  }
  return best;
};
export const plateOf = (t: Laid): string => {
  const p = pictures[t.picture ?? ""];
  return p ? `${p.title}. ${p.by}, ${p.year}` : "";
};
