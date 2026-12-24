export interface Round { id: string; dream: boolean; snow: number; most: number; ways: number[]; pace: number; stop: number; slow: number; patience: number; blade: number; reachOut: number; half: number; steep: number; paints: string[] }
export const out = (row: Pick<Round, "dream" | "snow" | "most">, snow: number, dream: boolean): number => (dream === row.dream && snow > row.snow ? row.most : 0);
export const speed = ({ pace, stop, slow }: Pick<Round, "pace" | "stop" | "slow">, gap: number): number => pace * Math.max(0, Math.min(1, (gap - stop) / (slow - stop)));
const STALE = 600;
export const worth = (straight: number, since: number, toss: number): number => straight * 0.7 + Math.min(1, since / STALE) * 1.6 + toss * 0.3;
export const longest = (on: boolean[]): number => { let most = 0, run = 0; for (const o of on) { run = o ? run + 1 : 0; most = Math.max(most, run); } return most; };
export const heated = (share: number, way: number): boolean => { const s = Math.sin(way * 78.233 + 3.1) * 43758.5453; return s - Math.floor(s) < share; };
