import raw from "./frame.json" with { type: "json" };

type Three = [number, number, number];
interface Side {
  rest: Three[];
  palm: Three[];
  eye: Three;
}
export interface Frame {
  bones: string[];
  above: number[];
  turn: [number, number, number, number][];
  his: Side;
  hers: Side;
}
export const frame = raw as unknown as Frame & Record<"girl" | "boy", Side & Pick<Frame, "turn">>;
export const isHers = (person: string): boolean => person.startsWith("Female");
