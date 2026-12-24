import told from "./rooms.json" with { type: "json" };

type Shop = readonly [ax: number, ay: number, bx: number, by: number, base: number, top: number, name: string, kind: string];
export interface Stretch { from: number; to: number; room: number }
const OFF = 0.7, LEAST = 0.6, STEPS = 16;
export const roomOf = (kind: string): number => { const last = kind.split("/").pop() ?? ""; return told.find((r) => r.for.some((w) => last.includes(w)))?.room ?? 1; };

/** A wall cut where one shop ends and the next begins; room 0 is a stretch without a shop of its own. */
export const stretches = ([ax, ay, bx, by]: readonly number[] | Float32Array, shops: readonly Shop[]): Stretch[] => {
  const long = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / long, uy = (by - ay) / long, found: Stretch[] = [];
  for (const [px, py, qx, qy, , , , kind] of shops) {
    const s = [[px, py], [qx, qy]].map(([x, y]) => ({ u: (x - ax) * ux + (y - ay) * uy, off: Math.abs((x - ax) * uy - (y - ay) * ux) })), from = Math.max(0, Math.min(s[0].u, s[1].u)), to = Math.min(long, Math.max(s[0].u, s[1].u));
    if (Math.max(s[0].off, s[1].off) < OFF && to - from > LEAST) found.push({ from, to, room: roomOf(kind) });
  }
  found.sort((a, b) => a.from - b.from);
  const out: Stretch[] = [];
  let at = 0;
  for (const f of found) {
    const from = Math.max(at, f.from);
    if (f.to - from < LEAST) continue;
    if (from - at > LEAST) out.push({ from: at, to: from, room: 0 });
    out.push({ ...f, from: from - at > LEAST ? from : at });
    at = f.to;
  }
  const last = out.at(-1);
  if (long - at > LEAST || !last) out.push({ from: at, to: long, room: 0 }); else last.to = long;
  return out;
};
/** The number of the wall part and the room behind its shop window in one number, as facade.glsl.js reads it. */
export const packed = (part: number, room: number): number => part + room / STEPS;
