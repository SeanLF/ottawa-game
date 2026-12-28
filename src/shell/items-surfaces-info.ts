import looks from "../contracts/material-looks.json" with { type: "json" };
import patterns from "../contracts/paving-patterns.json" with { type: "json" };
import surfaces from "../inside/surfaces.json" with { type: "json" };
import assets from "./items-surfaces-assets.json" with { type: "json" };
import { colourOf } from "./items-surfaces-colours.ts";

interface Asset {
  kb: number;
  source: string;
  licence: string;
}
export interface SurfaceInfo {
  used: number;
  what: string;
  kb?: number;
  source?: string;
  licence?: string;
  note?: string;
}
const PAVING = patterns as Record<string, { picture?: string }>,
  INSIDE = surfaces as Record<string, { picture?: string }>,
  TABLE = looks as Record<string, { [key: string]: unknown }>,
  ASSETS = assets as Record<string, Asset>,
  pavingUse = (file: string) => Object.entries(PAVING).filter(([name, row]) => (row.picture ?? name) === file).length,
  insideUse = (picture: string) => Object.values(INSIDE).filter((row) => row.picture === picture).length;
const title = (id: string) => id.split(":").slice(2).join(":");
const materialUse = (id: string): number => {
  if (id.startsWith("surface:shader:inside:")) return 1;
  if (id.startsWith("surface:shader:")) {
    const key = title(id),
      coat = TABLE[key]?.coat;
    return Object.entries(TABLE).filter(([, row]) => row.kind === "house" && row.coat === coat).length || 1;
  }
  if (id.startsWith("surface:inside:")) return 1;
  if (id.startsWith("surface:house:")) {
    const key = title(id),
      coat = TABLE[key]?.coat;
    return Object.entries(TABLE).filter(([, row]) => row.kind === "house" && row.coat === coat).length;
  }
  if (id.startsWith("surface:paving:")) {
    const key = "paving " + title(id);
    return Object.keys(TABLE).filter((name) => name === key).length;
  }
  return 1;
};
const textureUse = (id: string): { used: number; what: string } => {
  if (id.startsWith("surface:texture:paving:")) return { used: pavingUse(title(id)), what: "materials" };
  if (id.startsWith("surface:texture:nordic:")) {
    const coat = title(id);
    return {
      used: Object.values(TABLE).filter((row) => row.kind === "house" && row.coat === coat).length,
      what: "materials",
    };
  }
  if (id.startsWith("surface:texture:inside:")) {
    const role = title(id),
      picture = INSIDE[role]?.picture ?? role;
    return { used: insideUse(picture), what: "materials" };
  }
  return { used: 0, what: "materials" };
};
export const surfaceInfo = (item: { id: string; group?: string }): SurfaceInfo | null => {
  if (!item.id.startsWith("surface:")) return null;
  if (item.id.startsWith("surface:texture:")) {
    const { used, what } = textureUse(item.id),
      asset = ASSETS[item.id];
    return { used, what, ...(asset ?? {}) };
  }
  const role = item.id.match(/^surface:(?:shader:)?inside:(.+)$/)?.[1] as Parameters<typeof colourOf>[1];
  const missing = role ? colourOf("", role).missing : colourOf(title(item.id)).missing;
  return { used: materialUse(item.id), what: "materials", ...(missing ? { note: "No use found" } : {}) };
};
export const unusedByNobody = (item: { id: string; group?: string }): boolean => surfaceInfo(item)?.used === 0;
