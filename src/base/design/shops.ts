import told from "./rooms.json" with { type: "json" };

type Shop = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  base: number,
  top: number,
  name: string,
  kind: string,
];
export interface Stretch {
  from: number;
  to: number;
  room: number;
}
export interface Wall {
  line: readonly number[] | Float32Array;
  seed: number;
}
export interface Fitted extends Stretch {
  plan: number;
  signed: boolean;
}
export const PLANS = 4;
const OFF = 0.7,
  LEAST = 0.6,
  ROOMS = 16,
  MOST = 3,
  APART = 30,
  OFFICE = 1;
export const roomOf = (kind: string, name = ""): number => {
  const last = kind.split("/").pop() ?? "",
    called = name.toLowerCase();
  return (
    (
      told.rooms.find((r) => r.called?.some((w) => called.includes(w))) ??
      told.rooms.find((r) => r.for.some((w) => w && last.includes(w)))
    )?.room ?? OFFICE
  );
};
export const bayOf = (long: number, seed: number): number =>
  long / Math.max(1, Math.floor(long / (4.2 + (seed % 1)) + 0.5));

export const stretches = (
  [ax, ay, bx, by]: readonly number[] | Float32Array,
  shops: readonly Shop[],
  seed = 0,
  roomFor: (kind: string, name: string) => number = roomOf,
): Stretch[] => {
  const long = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / long,
    uy = (by - ay) / long,
    bay = bayOf(long, seed),
    count = Math.round(long / bay),
    rooms: number[] = Array.from({ length: count }, () => 0),
    owner: number[] = Array.from({ length: count }, () => -1),
    out: Stretch[] = [];
  shops.forEach(([px, py, qx, qy, , , name, kind], k) => {
    const s = [
        [px, py],
        [qx, qy],
      ].map(([x, y]) => ({ u: (x - ax) * ux + (y - ay) * uy, off: Math.abs((x - ax) * uy - (y - ay) * ux) })),
      from = Math.max(0, Math.min(s[0].u, s[1].u)),
      to = Math.min(long, Math.max(s[0].u, s[1].u));
    if (Math.max(s[0].off, s[1].off) > OFF || to - from < LEAST) return;
    const first = Math.min(count - 1, Math.floor((from + to) / 2 / bay));
    for (let n = 0; n < count; n += 1)
      if (n === first || ((n + 0.5) * bay > from && (n + 0.5) * bay < to)) {
        rooms[n] = roomFor(kind, name);
        owner[n] = k;
      }
  });
  for (let n = 0; n < count; n += 1) {
    const last = out.at(-1),
      to = n === count - 1 ? long : (n + 1) * bay;
    if (last && n && owner[n] === owner[n - 1] && (owner[n] >= 0 || Math.round((last.to - last.from) / bay) < MOST))
      last.to = to;
    else out.push({ from: last?.to ?? 0, to, room: rooms[n] });
  }
  return out;
};
export const inDream = (room: number, plan: number): number => (room < 3 ? 3 + (room - 1) * PLANS + plan : room);
export const fitted = (walls: readonly Wall[], shops: readonly Shop[]): Fitted[][] => {
  const seen = new Map<string, [number, number][]>();
  return walls.map(({ line, seed }) =>
    stretches(line, shops, seed).map((s) => {
      const [ax, ay, bx, by] = line,
        long = Math.hypot(bx - ax, by - ay),
        u = (s.from + s.to) / 2 / long,
        x = ax + (bx - ax) * u,
        y = ay + (by - ay) * u,
        dice = Math.floor(Math.abs(seed * 13 + ax * 7.3 + ay * 3.1 + s.from)),
        { unknown } = told;
      const rooms = s.room ? [s.room] : [0, 1, 2].map((k) => unknown[(dice + k * 5) % unknown.length]),
        keys = (room: number, plan: number) => [`now ${room} ${plan}`, `dream ${inDream(room, plan)} ${plan}`];
      let best = { room: rooms[0], plan: dice % PLANS },
        far = -1;
      for (const room of rooms)
        for (let k = 0; k < PLANS && far < APART; k += 1) {
          const plan = (dice + k) % PLANS,
            gap = Math.min(
              APART,
              ...keys(room, plan).flatMap((key) => (seen.get(key) ?? []).map(([px, py]) => Math.hypot(px - x, py - y))),
            );
          if (gap > far) {
            far = gap;
            best = { room, plan };
          }
        }
      for (const key of keys(best.room, best.plan)) seen.set(key, [...(seen.get(key) ?? []), [x, y]]);
      return { ...s, ...best, signed: s.room > 0 };
    }),
  );
};
export const packed = (part: number, room = 0, plan = 0): number => part + (room + plan / PLANS) / ROOMS;
