const NEAR = 0.6,
  MOST = 2.2,
  EDGE = 0.12;
export interface Far {
  far: number;
  owed: number;
  eyes: boolean;
}
export const zooms = ({ far, owed, eyes }: Far, out: number): Far => {
  if (eyes) {
    const more = Math.max(0, owed + out);
    return more >= EDGE ? { far: NEAR, owed: 0, eyes: false } : { far, owed: more, eyes };
  }
  const next = Math.min(MOST, far * Math.exp(out));
  if (next > NEAR) return { far: next, owed: 0, eyes };
  const less = far > NEAR ? 0 : Math.min(0, owed) + out;
  return less <= -EDGE ? { far: 1, owed: 0, eyes: true } : { far: NEAR, owed: less, eyes };
};
