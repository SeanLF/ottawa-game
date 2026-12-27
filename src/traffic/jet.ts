import { flight } from "./crawler.ts";

export const REST = 0.7;
export interface Jet {
  at: number[];
  to: number[];
  fume?: boolean;
  chute?: number;
}
export const lifeOf = ({ at, to, fume }: Jet): number => (fume ? 2.6 : flight(at[1], to[1] * 1.15) * 1.35 + REST);
