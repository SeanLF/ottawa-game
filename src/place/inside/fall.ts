import rows from "./fall.json" with { type: "json" };

type Spot = readonly [x: number, y: number];
type Ground = (x: number, y: number, z: number) => number | null;
export interface Stands {
  eye: number;
  lift: number;
  hop: number;
  high: number;
}
const ROUND = Array.from({ length: 8 }, (_, k): Spot => {
  const a = (k * Math.PI) / 4;
  return [Math.cos(a) * rows.foot, Math.sin(a) * rows.foot];
});

export interface Floor {
  floor: number;
  here: (x: number, y: number) => boolean;
}

export const falling = (floors: readonly Floor[], ground: Ground, slopes: (x: number, y: number) => number[]) => {
  const below = (x: number, y: number, z: number): number | null => {
      const under = [
        ...slopes(x, y),
        ...floors.filter((f) => f.floor <= z + rows.toe && f.here(x, y)).map((f) => f.floor),
      ].filter((top) => top <= z + rows.toe);
      return under.length ? Math.max(...under) : null;
    },
    stays = (x: number, y: number, { eye, lift, hop }: Stands): number | null => {
      if (lift > 0) return null;
      const floor = ground(x, y, eye);
      return floor !== null && (!hop || Math.abs(floor - eye) <= rows.step) ? floor : null;
    },
    rim = (x: number, y: number, feet: number, head: number): boolean =>
      floors.some((f) => f.floor > feet + rows.toe && f.floor < head && f.here(x, y));
  return {
    footing: (x: number, y: number, his: Stands): number | null => {
      const floor = stays(x, y, his);
      if (floor !== null) return floor;
      const { eye, lift, hop } = his;
      if (!lift && !hop && ROUND.some(([a, b]) => stays(x + a, y + b, his) !== null)) return eye;
      return below(x, y, eye + lift + hop);
    },
    may: ([x, y]: Spot, [a, b]: Spot, his: Stands): boolean => {
      if (stays(a, b, his) !== null) return true;
      const { eye, lift, hop, high } = his,
        feet = eye + lift + hop;
      if (!lift && !hop) return false;
      return below(a, b, feet) !== null && (!rim(a, b, feet, feet + high) || rim(x, y, feet, feet + high));
    },
  };
};
