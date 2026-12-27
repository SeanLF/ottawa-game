export const hash = (x: number, y: number) => {
  let a = (x * 0.1031) % 1,
    b = (y * 0.1031) % 1,
    c = a;
  if (a < 0) {
    a += 1;
    c += 1;
  }
  if (b < 0) b += 1;
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  const v = ((a + b) * c) % 1;
  return v < 0 ? v + 1 : v;
};
export const smooth = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
};
