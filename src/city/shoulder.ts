import rules from "./shoulder.json" with { type: "json" };

export interface Lane {
  at: number[];
  half: number;
  box: [number, number, number, number];
}
const [NEAR, GONE] = rules.near,
  f = (v: number) => v.toFixed(3);
export const mains = (ways: number[][]): Lane[] =>
  ways
    .filter((w) => w[6] >= rules.rank)
    .map((w) => {
      const at = w.slice(9),
        xs = at.filter((_, k) => k % 2 === 0),
        ys = at.filter((_, k) => k % 2 === 1);
      return { at, half: (w[2] * w[4]) / 2, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    });
export const sideOf = (lanes: Lane[], x0: number, y0: number, n: number, step: number): Float32Array => {
  const out = new Float32Array(n * n),
    long = (n - 1) * step;
  for (const {
    at,
    half,
    box: [ax, ay, bx, by],
  } of lanes) {
    const reach = half + GONE;
    if (ax > x0 + long + reach || bx < x0 - reach || ay > y0 + long + reach || by < y0 - reach) continue;
    for (let q = 2; q < at.length; q += 2) {
      const px = at[q - 2] - x0,
        py = at[q - 1] - y0,
        ux = at[q] - x0 - px,
        uy = at[q + 1] - y0 - py,
        l = ux * ux + uy * uy || 1;
      const from = (a: number, b: number) => Math.max(0, Math.ceil((Math.min(a, b) - reach) / step)),
        to = (a: number, b: number) => Math.min(n - 1, Math.floor((Math.max(a, b) + reach) / step));
      for (let v = from(py, py + uy); v <= to(py, py + uy); v += 1)
        for (let u = from(px, px + ux); u <= to(px, px + ux); u += 1) {
          const x = u * step - px,
            y = v * step - py,
            t = Math.max(0, Math.min(1, (x * ux + y * uy) / l)),
            off = Math.hypot(x - ux * t, y - uy * t) - half,
            k = v * n + u;
          out[k] = Math.max(out[k], Math.min(1, (GONE - off) / (GONE - NEAR)));
        }
    }
  }
  return out;
};
export const shoulderHead = "attribute float beside; varying float vBeside;",
  shoulderBody = "vBeside = beside;";
export const shoulder = `float hard = vBeside * smoothstep(-${f(rules.wide[1])}, -${f(rules.wide[0])}, lane1 + wob * 0.6) * (1.0 - road) * (1.0 - green) * (1.0 - smoothstep(-${f(rules.walk[1])}, -${f(rules.walk[0])}, side1)) * (1.0 - smoothstep(-0.05, 0.05, (m.g - 0.502) * 15.94));`;
