import { createHash } from "node:crypto";

export const textOf = (v: unknown): string =>
  JSON.stringify(v, (_, n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 + 0 : n)) ?? "";
export const digest = (what: string, long: number): string =>
  createHash("sha256").update(what).digest("base64url").slice(0, long);
