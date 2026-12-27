import type { House } from './style.ts';
import type { Mesh, Frame, Point, Spot } from './mesh.ts';
import type { Kit } from './kit.ts';
import type { Fittings } from './fittings.ts';
import type { Slot, Colour } from './slots.ts';

export type Hole = {
  u: Spot;
  y: Spot;
  deep: number;
  bottom: boolean;
  back: boolean;
  top?: boolean;
  rise?: number;
  lining?: Skin;
  line?: Spot[];
};
export type Skin = { slot: Slot; tint: Colour };
export type Placed = {
  mesh: string;
  side: number;
  at: Point;
  tint: string;
  turn?: number;
  yaw?: number;
  roll?: number;
  scale?: Point;
  glow?: number;
  kind?: 'row' | 'panes' | 'upper' | 'things' | 'trees';
};
export type Site = {
  b: House;
  side: number;
  mesh: Mesh;
  kit: Kit;
  frame: Frame;
  plain: boolean;
  clear: boolean;
  fittings: Fittings;
  street: (u: number, out: number) => number;
  wallAt: (y: number) => Skin;
  put: (
    mesh: string,
    at: Point,
    tint: string,
    more?: Pick<Placed, 'turn' | 'yaw' | 'roll' | 'scale' | 'glow' | 'kind'>,
  ) => void;
};
