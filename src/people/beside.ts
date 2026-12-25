export interface Shy { x: number; y: number; dx: number; dy: number; left: number }
export const yields = ({ x, y }: { x: number; y: number }, by: Shy): [dx: number, dy: number] => { const side = (x - by.x) * by.dy - (y - by.y) * by.dx, away = side < 0 ? -1 : 1; return [by.dy * away, -by.dx * away]; };
const ASIDE = 3, WAITS_FROM = 2.2, WAITS_TO = 4.2;
/** Where he goes who wants to go (gx, gy) and hears a bell or a gong behind him: aside first of all. */
export const clears = (gx: number, gy: number, at: { x: number; y: number }, by: Shy): [dx: number, dy: number] => { const [ax, ay] = yields(at, by); return [gx + ax * ASIDE, gy + ay * ASIDE]; };
/** At which share of his pace somebody goes whose companion is `lag` metres away: he waits for whoever is held up. */
export const tarries = (lag: number): number => Math.max(0, Math.min(1, (WAITS_TO - lag) / (WAITS_TO - WAITS_FROM)));
export interface Spot { x: number; y: number; face: number }
const CATCH = 5, SPINS = 3.4;
export const beside = ({ x, y, face }: Spot, side: number, back: number): [x: number, y: number] => [x + Math.sin(face) * side - Math.cos(face) * back, y - Math.cos(face) * side - Math.sin(face) * back];
export const keepUp = (me: Spot, lead: Spot & { pace: number }, side: number, back: number, dt: number, free: (x: number, y: number) => boolean): Spot => {
  const ahead = lead.pace / CATCH, [wx, wy] = beside(lead, side, back - ahead), [gx, gy] = free(wx, wy) ? [wx, wy] : beside(lead, side * 0.15, Math.abs(back) + 0.8 - ahead), dx = gx - me.x, dy = gy - me.y, far = Math.hypot(dx, dy), share = Math.min(1, dt * CATCH), turned = far > 0.6 ? Math.atan2(dy, dx) : lead.face, left = Math.atan2(Math.sin(turned - me.face), Math.cos(turned - me.face)), most = Math.min(1, (4 * dt) / Math.max(1e-6, far * share));
  return { x: me.x + dx * share * most, y: me.y + dy * share * most, face: me.face + Math.max(-SPINS * dt, Math.min(SPINS * dt, left * Math.min(1, dt * 6))) };
};
