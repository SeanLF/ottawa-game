import type { Spot } from "../index.ts";
import { distance } from "../protected-places.ts";
import type { Team } from "./shot-flight.ts";

export interface FlagMatch {
  place: number;
  score: readonly [number, number];
  team: Team | null;
  held: number;
  winner: Team | null;
}
export interface Contestant extends Spot {
  team: Team;
  alive: boolean;
}

export const flags = (place = 0): FlagMatch => ({ place, score: [0, 0], team: null, held: 0, winner: null });

export const holdFlag = (
  state: FlagMatch,
  flag: Spot,
  players: readonly Contestant[],
  dt: number,
  rules: { radius: number; capture: number; places: number },
): FlagMatch => {
  if (state.winner !== null) return state;
  const count = [0, 0];
  for (const p of players) if (p.alive && distance(p, flag) <= rules.radius) count[p.team] += 1;
  if (count[0] === count[1]) return { ...state, team: null, held: 0 };
  const team = count[0] > count[1] ? 0 : 1;
  const held = (state.team === team ? state.held : 0) + dt;
  if (held < rules.capture) return { ...state, team, held };
  const score: [number, number] = [...state.score];
  score[team] += 1;
  const place = state.place + 1;
  if (place === rules.places)
    return { ...state, score, team, held: rules.capture, winner: score[0] > score[1] ? 0 : 1 };
  return { place, score, team: null, held: 0, winner: null };
};
