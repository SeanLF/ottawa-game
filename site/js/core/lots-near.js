export function lotsNear(D, buf, x, z, R) {
  const v = new DataView(buf),
    [ox, oz] = D.o,
    out = [],
    a = (x - R - ox) * 2,
    b = (x + R - ox) * 2,
    c = (z - R - oz) * 2,
    d = (z + R - oz) * 2;
  for (let o = 0; o + 14 <= v.byteLength; o += 14) {
    const X = v.getUint16(o, true);
    if (X < a || X > b) continue;
    const Z = v.getUint16(o + 2, true);
    if (Z < c || Z > d) continue;
    const an = (v.getUint16(o + 6, true) / 65535) * Math.PI * 2;
    out.push([X / 2 + ox, Z / 2 + oz, Math.sin(an), Math.cos(an), v.getUint8(o + 4) / 8, v.getUint8(o + 5) / 8]);
  }
  return out;
}
