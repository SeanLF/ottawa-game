import type { UnitLook } from './shop-look.ts';
import type { Lettering } from './js/names.js';

type Shop = {
  trade: string;
  goods: string;
  sector: number;
  paint: string;
  sash: string;
  ink: string;
  name: string;
  line: string;
  letters: Lettering;
};
type Hand = 'low' | 'high' | 'middle';
type Lot = { side: number; u: number; wide: number; floor: number; high: number; band: number; look: UnitLook };
export type Unit =
  | (Lot & { kind: 'shop'; hand: Hand; shop: Shop; rank: number; deep: number })
  | (Lot & { kind: 'show'; shop: Shop; rank: number })
  | (Lot & { kind: 'stairs'; paint: string; number: number });
