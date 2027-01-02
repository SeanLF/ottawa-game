import type { Inside } from "../../place/buildings/interiors/index.ts";

const WIDE = 12,
  UPSTAIRS = 66;

const standsFor = (part: object): Inside => part as Inside;

export const hall = (x: number, y: number): Inside => {
  const within = (a: number, b: number): boolean => a > x && a < x + WIDE && Math.abs(b - y) < WIDE / 2;
  const edges = Float32Array.from([
    ...[x, y - WIDE / 2, x + WIDE, y - WIDE / 2],
    ...[x + WIDE, y - WIDE / 2, x + WIDE, y + WIDE / 2],
    ...[x + WIDE, y + WIDE / 2, x, y + WIDE / 2],
  ]);
  const gate = { door: { out: [-1, 0] } };
  const walk = {
    edges,
    story: (level: number) => ({ floor: level ? UPSTAIRS : 60 }),
    ground: (a: number, b: number) => (within(a, b) ? 60 : null),
    footing: (a: number, b: number) => (within(a, b) ? 60 : null),
    may: (_: readonly number[], [a, b]: readonly number[]) => within(a, b),
    straight: (_: readonly number[], [a, b]: readonly number[]) => within(a, b),
    posts: () => [{ x: x + 8, y: y + 2, r: 0.5, tall: 2 }],
  };
  return standsFor({
    walk,
    ground: walk.ground,
    footing: walk.footing,
    may: walk.may,
    posts: walk.posts,
    porch: (a: number, b: number) => (Math.abs(a - x) < 3 && Math.abs(b - y) < 3 ? gate : null),
    nearest: () => gate,
    outside: (_: unknown, by: number) => [x - by, y],
    before: () => [x, y],
    inner: () => [x + 3, y],
    lane: (a: number, b: number) =>
      within(a, b) && b > y + 4 ? { hold: (hx: number) => [hx, y + 5], floor: () => 61 } : null,
    mouth: (a: number, b: number) => Math.abs(a - x) < 1 && Math.abs(b - y) < 1,
    faces: () => false,
    close: () => true,
    carry: () => {},
    pass: () => {},
    outer: undefined,
  });
};
