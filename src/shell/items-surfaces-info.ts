import patterns from "../contracts/paving-patterns.json" with { type: "json" };
import assets from "./items-surfaces-assets.json" with { type: "json" };
import { colourOf } from "./items-surfaces-colours.ts";
import { usageLine, usageOf } from "./items-surfaces-usage.ts";

interface Asset {
  kb: number;
  source: string;
  licence: string;
}
export interface SurfaceInfo {
  used?: number;
  what?: string;
  says?: string;
  kb?: number;
  source?: string;
  licence?: string;
  note?: string;
}
const PAVING = patterns as Record<string, { picture?: string }>,
  ASSETS = assets as Record<string, Asset>;
const title = (id: string) => id.split(":").slice(2).join(":");
const keyOf = (id: string): { key: string; role?: string } => {
  const role = id.match(/^surface:(?:shader:)?inside:(.+)$/)?.[1];
  if (role) return { key: role, role };
  const texture = id.match(/^surface:texture:(nordic|inside):(.+)$/);
  if (texture) {
    const [, kind, name] = texture;
    if (kind === "inside") return { key: name, role: name };
    const coat = name;
    return { key: `nordic ${coat}` };
  }
  return { key: title(id) };
};
const surfaceUsage = (id: string) => {
  if (id.startsWith("surface:texture:paving:")) return undefined;
  const { key, role } = keyOf(id);
  return usageOf(key, role);
};
export const surfaceInfo = (item: { id: string; group?: string }): SurfaceInfo | null => {
  if (!item.id.startsWith("surface:")) return null;
  const usage = surfaceUsage(item.id),
    treats = item.id.startsWith("surface:texture:"),
    asset = treats ? ASSETS[item.id] : undefined;
  if (treats && item.id.startsWith("surface:texture:paving:")) {
    const file = title(item.id),
      count = Object.entries(PAVING).filter(([name, row]) => (row.picture ?? name) === file).length;
    return { used: count, what: "materials", ...(asset ?? {}) };
  }
  const role = item.id.match(/^surface:(?:shader:)?inside:(.+)$/)?.[1] as Parameters<typeof colourOf>[1];
  const missing = role ? colourOf("", role).missing : colourOf(title(item.id)).missing;
  return {
    ...(usage ? { used: usage.used, says: usageLine(usage) } : {}),
    ...(asset ?? {}),
    ...(missing ? { note: "No use found" } : {}),
  };
};
export const unusedByNobody = (item: { id: string; group?: string }): boolean => surfaceInfo(item)?.used === 0;
