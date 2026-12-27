/** The ring round the hub cut into equal parts, one for each picture: a disc cuts too much of a street away. */
export interface Part {
  d: string;
  box: { x: number; y: number; width: number; height: number };
  name: { x: number; y: number };
}
const at = (r: number, a: number): [number, number] => [r * Math.sin(a), -r * Math.cos(a)];
/** Part `n` of `of`, clockwise from the top, between two radii. Its sides run parallel to those of its neighbours, `air` apart. `soft` is drawn round it later as a stroke, which makes its corners round. */
export const partOf = (
  n: number,
  of: number,
  { inner, outer, air, soft }: { inner: number; outer: number; air: number; soft: number },
): Part => {
  const middle = (n / of) * 2 * Math.PI,
    half = Math.PI / of,
    near = inner + soft,
    far = outer - soft,
    trim = air / 2 + soft,
    a = half - Math.asin(trim / far),
    b = half - Math.asin(trim / near);
  const p = [at(far, middle - a), at(far, middle + a), at(near, middle + b), at(near, middle - b)].map((q) =>
    q.map((v) => v.toFixed(2)).join(" "),
  );
  const edge = Array.from({ length: 33 }, (_, k) => k / 16 - 1).flatMap((k) => [
      at(far, middle + a * k),
      at(near, middle + b * k),
    ]),
    xs = edge.map(([x]) => x),
    ys = edge.map(([, y]) => y),
    x = Math.min(...xs) - soft,
    y = Math.min(...ys) - soft,
    [mx, my] = at((inner + outer) / 2, middle);
  return {
    d: `M${p[0]}A${far} ${far} 0 0 1 ${p[1]}L${p[2]}A${near} ${near} 0 0 0 ${p[3]}Z`,
    box: { x, y, width: Math.max(...xs) + soft - x, height: Math.max(...ys) + soft - y },
    name: { x: mx, y: my },
  };
};
