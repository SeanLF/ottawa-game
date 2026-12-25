import * as THREE from "three";
import { z } from "zod";
import raw from "./art.json" with { type: "json" };
import type { Laid } from "./fittings.ts";

const amount = z.number().positive();
export const { pictures } = z.strictObject({ why: z.string(), pictures: z.record(z.string(), z.strictObject({ title: z.string().min(1), by: z.string().min(1), year: amount.int(), wide: amount, from: z.url() })) }).parse(raw);
/** How far before the wall the canvas is, from how far he reads its plate, and how far beside the middle of his view it may hang, in radians. */
const OUT = 0.056, READS = 9, ASIDE = 0.2;
/** What is painted, in the frame of the hall: each picture comes from its own file, and until it is there the canvas is bare. */
export const hung = (things: readonly Laid[], foot: (t: Laid) => number): THREE.Group => {
  const all = new THREE.Group(), loader = new THREE.TextureLoader();
  for (const t of things) {
    if (!t.picture) continue;
    const high = t.size[1] ?? 3, look = new THREE.MeshStandardMaterial({ color: "#6d6354", roughness: 0.75 }), m = new THREE.Mesh(new THREE.PlaneGeometry(t.wide, high), look);
    m.position.set(t.at[0] + Math.cos(t.turn) * OUT, foot(t) + high / 2, -(t.at[1] + Math.sin(t.turn) * OUT));
    m.rotation.y = t.turn + Math.PI / 2;
    all.add(m);
    loader.load(`/models/art/${t.picture}.webp`, (map) => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; look.map = map; look.color.set("#ffffff"); look.needsUpdate = true; }, undefined, () => { console.warn("no picture", t.picture); });
  }
  return all;
};
/** The picture he looks at, from its front and near enough to read what is under it. */
export const looked = (things: readonly Laid[], him: { x: number; y: number; look: number }): Laid | null => {
  let best: Laid | null = null, least = ASIDE;
  for (const t of things) {
    if (!t.picture) continue;
    const dx = t.at[0] - him.x, dy = t.at[1] - him.y, far = Math.hypot(dx, dy), off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - him.look), Math.cos(Math.atan2(dy, dx) - him.look)));
    if (far < READS && off < least && dx * Math.cos(t.turn) + dy * Math.sin(t.turn) < 0) { best = t; least = off; }
  }
  return best;
};
export const plateOf = (t: Laid): string => { const p = pictures[t.picture ?? ""]; return p ? `${p.title}. ${p.by}, ${p.year}` : ""; };
