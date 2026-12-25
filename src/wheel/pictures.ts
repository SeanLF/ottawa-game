const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
/** Taken by `shoot.ts` of the models that stand in the city. What has none keeps its symbol. */
export const pictureOf = (id: string): string | undefined => files[`./pictures/${id}.webp`];
