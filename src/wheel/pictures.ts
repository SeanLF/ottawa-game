import { past } from "../core/past";

const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
/** Taken by `shoot.ts` of the models that stand in the city. What has none keeps its symbol. In the 1890s the one with the clothes of the time goes first. */
export const pictureOf = (id: string): string | undefined =>
  (past() ? files[`./pictures/${id}-old.webp`] : undefined) ?? files[`./pictures/${id}.webp`];
