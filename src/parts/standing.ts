// @ts-nocheck
/** A free wall of stone or concrete: from one place to another, half its thickness, and its top as [metres along, height]. open: up to that length its foot hangs at that height. lean moves the top sideways. */
export const standing = (d, from, to, half, tops, { open, foot = -2, look = "masonry:3", tone, lean = 0 }) => {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
    w = [(to[0] - from[0]) / l, (to[1] - from[1]) / l],
    n = [w[1], -w[0]],
    shift = (z) => (lean * (z - foot)) / (tops[0][1] - foot),
    at = (u, e, z, s = 0) => [
      from[0] + w[0] * u + n[0] * (half * e + s),
      from[1] + w[1] * u + n[1] * (half * e + s),
      z,
    ],
    low = (u) => (open && u < open[0] ? open[1] : foot);
  const cuts = [...new Set([...tops.map((t) => t[0]), ...(open ? [open[0]] : [])])].sort((a, b) => a - b),
    high = (u) => {
      const k = Math.max(
          1,
          tops.findIndex((t) => t[0] >= u),
        ),
        [a, b] = [tops[k - 1], tops[k]];
      return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
    },
    up = (u, e) => at(u, e, high(u), shift(high(u))),
    at0 = (u, e, z) => at(u, e, z, shift(z));
  for (let k = 1; k < cuts.length; k += 1) {
    const [a, b] = [cuts[k - 1], cuts[k]],
      z = low((a + b) / 2);
    for (const e of [-1, 1])
      d.face([at0(a, e, z), at0(b, e, z), up(b, e), up(a, e)], [n[0] * e, n[1] * e, 0], look, tone, [
        [a, z, l, 1],
        [b, z, l, 1],
        [b, high(b), l, 1],
        [a, high(a), l, 1],
      ]);
    d.face([up(a, -1), up(b, -1), up(b, 1), up(a, 1)], [0, 0, 1], look, tone, [
      [a, 0, 9, 1],
      [b, 0, 9, 1],
      [b, half * 2, 9, 1],
      [a, half * 2, 9, 1],
    ]);
    if (z > foot) d.face([at0(a, -1, z), at0(b, -1, z), at0(b, 1, z), at0(a, 1, z)], [0, 0, -1], look, tone);
  }
  if (open)
    d.face(
      [at0(open[0], -1, foot), at0(open[0], 1, foot), at0(open[0], 1, open[1]), at0(open[0], -1, open[1])],
      [-w[0], -w[1], 0],
      look,
      tone,
    );
  for (const [u, e] of [
    [0, -1],
    [l, 1],
  ])
    d.face([at0(u, -1, low(u)), at0(u, 1, low(u)), up(u, 1), up(u, -1)], [w[0] * e, w[1] * e, 0], look, tone, [
      [0, low(u), half * 2, 1],
      [half * 2, low(u), half * 2, 1],
      [half * 2, high(u), half * 2, 1],
      [0, high(u), half * 2, 1],
    ]);
  return { at, l, n };
};
