const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
export const pictureOf = (name: string): string => {
  const found = files[`./pictures/${name}.webp`];
  if (!found) console.error("no picture", name);
  return found ?? "";
};
