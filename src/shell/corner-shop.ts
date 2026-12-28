export interface Placement {
  thing: string;
  at: [number, number];
  turn?: number;
  variant?: string | number;
  up?: number;
  scale?: number;
  parts?: Placement[];
  kind?: string;
  outline?: Outline;
}

export interface Outline {
  x: number;
  y: number;
  w: number;
  d: number;
}

const SETS: Record<string, readonly string[]> = {
  "bakery-shelves": [
    "croissant",
    "carrot-cake",
    "chocolate-cake",
    "jar",
    "board",
    "bowl",
    "basket",
    "kettle",
    "coffee-cart",
  ],
  "bakery-counter": ["board", "bowl", "croissant", "carrot-cake", "chocolate-cake", "jar", "kettle", "basket"],
  market: [
    "apple",
    "pear",
    "lemon",
    "bananas",
    "crate-a",
    "crate-b",
    "basket",
    "jar",
    "carrot-cake",
    "croissant",
    "board",
    "bowl",
    "kettle",
    "barrel",
  ],
};

const LEVELS: Record<string, readonly number[]> = {
  "bakery-shelves": [0.88, 1.38, 1.86],
  "bakery-counter": [0],
  market: [0],
};

const seedOf = (text: string, seed: number): number => {
  let h = (seed >>> 0) ^ 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
};

const chance = (seed: number): (() => number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const rounded = (value: number): number => Math.round(value * 100) / 100;

export const shop = (kind: string, outline: Outline, seed: number): Placement[] => {
  const goods = SETS[kind],
    levels = LEVELS[kind];
  if (!goods || !levels || outline.w <= 0 || outline.d <= 0) return [];
  const random = chance(seedOf(kind, seed)),
    cols = Math.max(1, Math.floor(outline.w / 0.62)),
    cell = outline.w / cols,
    bag = [...goods],
    out: Placement[] = [];
  for (const [row, level] of levels.entries()) {
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    for (let col = 0; col < cols; col += 1) {
      const thing = bag[(col + row * 3) % bag.length];
      const x = outline.x + cell * (col + 0.5) + (random() - 0.5) * cell * 0.2,
        y = outline.y + outline.d * 0.5 + (random() - 0.5) * outline.d * 0.25;
      out.push({
        thing,
        at: [rounded(x), rounded(y)],
        turn: rounded((random() - 0.5) * 0.8),
        up: level,
        variant: seed * 100 + row * 10 + col,
      });
    }
  }
  return out;
};
