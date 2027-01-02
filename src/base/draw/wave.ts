import rules from "./wave.json" with { type: "json" };

export const { blend, end } = rules;
export const front = (seconds: number, lift: number): number => {
  const reach = Math.min(rules.far, Math.max(rules.near, rules.near + rules.high * lift)),
    t = Math.max(0, seconds) / rules.seconds;
  return Math.min(end, reach * (t < 1 ? t * t : 2 * t - 1));
};

type Edge = { x: number; y: number; z: number; w: number };
export const beforeFront = (edge: Edge, x?: number, y?: number): boolean =>
  edge.w !== 0 && (x === undefined || y === undefined || Math.hypot(x - edge.x, y - edge.y) > edge.z);
export const dreamAt = (edge: Edge, x: number, y: number): number => {
  const w = Math.min(1, Math.max(0, (edge.z - Math.hypot(x - edge.x, y - edge.y)) / blend)),
    smooth = w * w * (3 - 2 * w);
  return edge.w > 0.5 ? smooth : 1 - smooth;
};
export const dreamless = ({ z, w }: Pick<Edge, "z" | "w">): boolean => w > 0.5 && z <= 0;
export const edgeParts = ({ x, y, z, w }: Edge): number[] => [x, y, z, w];
export const dreamed = (edge: Edge, x: number, y: number): boolean => dreamAt(edge, x, y) > 0.5;

export const warmLimit = rules.warm;
export const mayStart = (ready: boolean, now: number, deadline: number): boolean => ready || now >= deadline;

const LAID = 1e5,
  PACE = 55,
  GATHERS = 0.25;
export const edgeSide = (z: number, last: number, still: boolean, reach: number): number => {
  if (z === last) return 0;
  return still || z > reach ? -1 : 1;
};
export const drifted = (z: number, dt: number, moving: boolean): number =>
  z < LAID && moving ? z + dt * (PACE + z * GATHERS) : z;
