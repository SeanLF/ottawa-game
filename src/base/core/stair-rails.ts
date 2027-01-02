type Segment = [number, number, number, number];
export interface Slope {
  line: Segment;
  foot: number;
  rise: number;
}
const STEP = 0.04,
  THIN = 0.01,
  LOOSE = -1;
export const pieces = (
  { line: [ax, ay, bx, by], foot, rise }: Slope,
  many: number,
): { line: Segment; foot: number }[] =>
  Array.from({ length: many }, (_, k) => {
    const [u, v] = [k / many, (k + 1) / many];
    return {
      line: [ax + (bx - ax) * u, ay + (by - ay) * u, ax + (bx - ax) * v, ay + (by - ay) * v],
      foot: foot + (rise * (u + v)) / 2,
    };
  });
export const drawnSteps = ({ rise }: Slope): number => Math.max(1, Math.ceil(Math.abs(rise) / STEP));
export const railEdges = (slope: Slope, top: number): number[] =>
  pieces(slope, drawnSteps(slope)).flatMap(({ line, foot }) => [...line, THIN, top, foot, LOOSE]);
