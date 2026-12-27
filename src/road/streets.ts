export type Named = [name: string, line: number[]];
/** The streets of 1893 and their names of then, read once he first goes there, and the waters that had one. */
let then: Named[] | null = null;
const waters: Named[] = [];
export const formerly = (toLocal: (lng: number, lat: number) => readonly [number, number]): Named[] => {
  if (!then) {
    then = [];
    import("../old/map.json").then(
      ({ default: { street, water } }) => {
        waters.push(
          ...water.features.flatMap(({ properties, geometry }) =>
            "name" in properties && properties.name
              ? [[properties.name, geometry.coordinates[0].flatMap(([lng, lat]) => [...toLocal(lng, lat)])] as Named]
              : [],
          ),
        );
        then = street.features.flatMap(({ properties, geometry }) =>
          "name" in properties && properties.name
            ? [[properties.name, geometry.coordinates.flatMap(([lng, lat]) => [...toLocal(lng, lat)])] as Named]
            : [],
        );
      },
      () => {
        then = null;
      },
    );
  }
  return then;
};
const NEAR = 30;
const holds = (c: readonly number[], x: number, y: number): boolean => {
  let inside = false;
  for (let k = 0, m = c.length - 2; k < c.length; m = k, k += 2)
    if (c[m + 1] > y !== c[k + 1] > y && x < c[m] + ((y - c[m + 1]) / (c[k + 1] - c[m + 1])) * (c[k] - c[m]))
      inside = !inside;
  return inside;
};
export const streetAt = (roads: Named[], x: number, y: number): string => {
  let best = NEAR,
    text = "";
  for (const [name, c] of roads)
    for (let k = 2; k < c.length; k += 2) {
      const ax = c[k - 2],
        ay = c[k - 1],
        dx = c[k] - ax,
        dy = c[k + 1] - ay,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
        q = Math.hypot(x - ax - dx * u, y - ay - dy * u);
      if (q < best) {
        best = q;
        text = name;
      }
    }
  return text;
};
/** What he is at in the 1890s: the water he stands or flies over, or the nearest name, of a street or of a water. */
export const formerlyAt = (roads: Named[], x: number, y: number, pools: Named[] = waters): string =>
  pools.find(([, c]) => holds(c, x, y))?.[0] ?? streetAt([...roads, ...pools], x, y);
