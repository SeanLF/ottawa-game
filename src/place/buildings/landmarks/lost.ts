import { closeSync, openSync, readSync } from "node:fs";

export const lost = (before: number | null | undefined, now: number, share = 0.07, why?: string): string | null => {
  if (before === null || before === undefined || before <= 0) return null;
  if (now >= before) return null;
  const drop = (before - now) / before;
  if (drop <= share) return null;
  const pct = (drop * 100).toFixed(1);
  const allowed = +(share * 100).toFixed(1);
  return `lost ${before - now} of ${before} triangles (${pct} %, allowed ${allowed} %)${why ? `: ${why}` : ""}`;
};

export const glbCount = (path: string): number => {
  const fd = openSync(path, "r");
  try {
    const head = Buffer.alloc(20);
    readSync(fd, head, 0, 20, 0);
    const length = head.readUInt32LE(12);
    const json = Buffer.alloc(length);
    readSync(fd, json, 0, length, 20);
    const gltf = JSON.parse(json.toString("utf8"));
    let count = 0;
    for (const mesh of gltf.meshes ?? [])
      for (const primitive of mesh.primitives ?? [])
        if (primitive.indices !== undefined) count += Math.floor(gltf.accessors[primitive.indices].count / 3);
    return count;
  } finally {
    closeSync(fd);
  }
};
