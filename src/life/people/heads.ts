import type * as THREE from "three";
import { unpack } from "../../base/asset-loading/ktx2-loader.ts";
import { holder } from "../../base/core/placeholder-texture.ts";
import { phone } from "../../base/quality/settings.ts";
import { type FineUniforms, fineUniforms } from "./face-detail.ts";
import rows from "./heads.json" with { type: "json" };
import { roomIn } from "./lending-pool.ts";

export interface Head {
  uHead: THREE.IUniform<THREE.Texture | null>;
  uClose: THREE.IUniform<number>;
  uOval: THREE.IUniform<number>;
  fine: FineUniforms;
  kept: boolean;
}
export const REACH = rows.reach;
const KEPT = { most: phone ? rows.phone.kept : rows.kept, rests: rows.rests };
const blank = holder(128, 128, 0, 128);
blank.needsUpdate = true;
export const headOf = (kept = false): Head => ({
  uHead: { value: blank },
  uClose: { value: 0 },
  uOval: { value: 0 },
  fine: fineUniforms(),
  kept,
});

const held = new Map<string, { head: Promise<THREE.Texture>; users: Set<Head>; at: number; there: boolean }>();
export const lends = (id: string, to: Head): void => {
  const now = performance.now(),
    had = held.get(id);
  let spare: string | null = null;
  if (!had && !to.kept) {
    const loose = [...held].filter(([, h]) => ![...h.users].some((u) => u.kept));
    const room = roomIn(loose, now, KEPT);
    if (!room) return;
    spare = room.gives;
  }
  const one = had ?? {
    head: unpack(`/models/folk/${rows.files}-${id}.ktx2`),
    users: new Set<Head>(),
    at: 0,
    there: false,
  };
  one.at = now;
  if (one.users.has(to)) return;
  one.users.add(to);
  held.set(id, one);
  one.head.then(
    (t) => {
      one.there = true;
      if (one.users.has(to)) {
        to.uHead.value = t;
        to.uClose.value = 1;
      }
    },
    (e: unknown) => {
      console.warn("a face stays plain", id, String(e));
    },
  );
  const gone = spare === null ? undefined : held.get(spare);
  if (spare === null || !gone) return;
  held.delete(spare);
  for (const u of gone.users) {
    u.uHead.value = blank;
    u.uClose.value = 0;
  }
  gone.users.clear();
  gone.head.then(
    (t) => {
      t.dispose();
    },
    () => undefined,
  );
};
export const leaves = (id: string, from: Head): void => {
  held.get(id)?.users.delete(from);
  from.uHead.value = blank;
  from.uClose.value = 0;
};
