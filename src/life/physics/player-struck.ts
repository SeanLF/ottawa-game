interface Pose {
  ride: string | null;
  x: number;
  y: number;
  z: number;
  face: number;
  goes: { x: number; y: number };
}
interface Body {
  steel: boolean;
  front: number;
  rear: number;
  wide: number;
}

export const struck = <R extends string, H extends object>(
  { ride, x, y, z, face, goes }: Pose & { ride: R | null },
  body: (ride: R) => Body,
  hull: () => H | null,
  weight: (ride: R) => number,
  self: object,
) => {
  if (!ride) return null;
  const shape = body(ride);
  if (!shape.steel) return null;
  return {
    ...(hull() ?? { of: self, model: ride }),
    x,
    y,
    z,
    face,
    vx: goes.x,
    vy: goes.y,
    front: shape.front,
    rear: shape.rear,
    wide: shape.wide,
    heavy: weight(ride),
  };
};
