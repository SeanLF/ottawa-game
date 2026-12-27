/** How far behind him the camera goes, as a share of what the shot asks for. */
const NEAR = 0.6,
  MOST = 2.2,
  /** So much more, once it is all the way in, takes it into his eyes, and so much back out of them. */ EDGE = 0.12;
export interface Far {
  far: number;
  owed: number;
  eyes: boolean;
}
/** `out` is above zero for further away. All the way in are his own eyes; whoever comes out of them starts right behind him. */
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
