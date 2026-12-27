type At = (x: number, y: number) => boolean;
const RING = 3,
  INLAND = 2.2,
  FAR = 480,
  EASE = 3;
export const settling = (lift: number, above: number, speed: number, dt: number): number =>
  above + (lift - above) * Math.exp(-(lift > above ? Math.min(speed / Math.max(lift - above, 1e-3), EASE) : EASE) * dt);
export const shore = (x: number, y: number, wet: At, fits: At, most = FAR): [number, number] | null => {
  for (let r = RING; r <= most; r += RING + r * 0.02) {
    const n = Math.max(12, Math.ceil((2 * Math.PI * r) / (RING + r * 0.02)));
    for (const deep of [INLAND, INLAND * 2])
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * 2 * Math.PI,
          c = Math.cos(a),
          s = Math.sin(a),
          px = x + c * r,
          py = y + s * r,
          qx = px + c * deep,
          qy = py + s * deep;
        if (!wet(px, py) && !wet(qx, qy) && fits(qx, qy)) return [qx, qy];
      }
  }
  return null;
};
const NEAR = 2.5,
  DOWN = 4;
/** On foot nobody hangs a step above the street: whoever stops rising that low comes down again. Higher up he stays where he is. In metres. */
export const sinks = (lift: number, base: number, rises: boolean, dt: number): number =>
  rises || lift <= base || lift - base >= NEAR ? lift : Math.max(base, lift - DOWN * dt);
