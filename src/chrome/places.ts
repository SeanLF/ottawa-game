import { nearestOn, type Spot } from "./photos";

export interface Deck { P: [number, number, number][]; W: number; name: string }
export type Road = [string, number[]];
interface Landmark { name: string; mx: number; my: number; r: number }
export const landmarks: Promise<Landmark[]> = fetch("/models/index.json").then((r) => r.json()).then((l: Landmark[]) => [...new Map(l.map((m) => [m.name, m])).values()]);
export const english = (name: string) => name.replace(/^Pont (?:de la |du |d'|)(.+?)(?: Bridge)?$/, "$1 Bridge");
export const deckName = (decks: Deck[], { x, y }: Spot) => {
  for (const d of decks) for (let k = 1; k < d.P.length; k += 1) {
    const p = nearestOn(d.P[k - 1][0], d.P[k - 1][1], d.P[k][0], d.P[k][1], x, y);
    if (Math.hypot(p.x - x, p.y - y) < d.W) return english(d.name);
  }
  return "";
};
