import { past } from "../../base/core/old-city-check.ts";

const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
export const pictureOf = (id: string): string | undefined =>
  (past() ? files[`./pictures/${id}-old.webp`] : undefined) ?? files[`./pictures/${id}.webp`];
