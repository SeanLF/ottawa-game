import { resolve, table, type Flat } from "../design/things.ts";

export const families = ["tulips", "stage", "bunting", "lights", "stall", "ribs", "carved"] as const;
type Family = (typeof families)[number];

export interface Piece extends Flat {
  family: Family;
  variant: string;
  shape: string;
}

export const variantsOf = (family: Family): string[] => {
  const row = table.get(`event:${family}`);
  return row && "variants" in row ? Object.keys(row.variants ?? {}) : [];
};

export const variantOf = (family: Family, variant: string): Piece => {
  const [flat] = resolve(`event:${family}`, { variant });
  const leaf = table.get(flat.leaf);
  if (!leaf || !("shape" in leaf)) throw new Error(`no shape for ${family} ${variant}`);
  return { ...flat, family, variant, shape: leaf.shape };
};

const pieces = new Map<string, Piece>(
  families.flatMap((family) =>
    variantsOf(family).map((variant) => [`${family}_${variant}`, variantOf(family, variant)] as const),
  ),
);

export const pieceOf = (name: string): Piece | undefined => pieces.get(name);
