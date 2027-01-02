import rules from "./decorated-cars.json" with { type: "json" };

export interface Town {
  x: number;
  y: number;
  style: string;
  out: number;
}
export const admitted = (share: number, { x, y, style, out }: Town): number => {
  const [west, south, east, north] = rules.box;
  return out < rules.most && rules.styles.includes(style) && x > west && x < east && y > south && y < north ? share : 0;
};
export const slowest = (model: string): number => (model === rules.id ? rules.kmh / 3.6 : Infinity);
