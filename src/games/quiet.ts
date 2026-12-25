import table from "./quiet.json" with { type: "json" };

const { room, places } = table as { room: number; places: { name: string; ring: [number, number][] }[] };
const rows = places.map(({ name, ring }) => ({ name, ring, low: [0, 1].map((k) => Math.min(...ring.map((p) => p[k])) - room), high: [0, 1].map((k) => Math.max(...ring.map((p) => p[k])) + room) }));
const near = (x: number, y: number, ring: [number, number][]): boolean => {
  let inside = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[j], [bx, by] = ring[k], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < room) return true;
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) inside = !inside;
  }
  return inside;
};
export const quietAt = (x: number, y: number): string | null => rows.find(({ low, high, ring }) => x > low[0] && y > low[1] && x < high[0] && y < high[1] && near(x, y, ring))?.name ?? null;
