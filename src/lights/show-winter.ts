import { atan, float, min, mix, smoothstep, step, vec2, vec3 } from "three/tsl";
import { type F, fbm, h1, h2, n2, spin, tower, type V2, type V3 } from "./show-base.ts";

export const crystal = (q: V2, own: F): F => {
  const a0 = atan(q.y, q.x),
    r = q.length(),
    a = a0.mod(1.0472).sub(0.5236).abs(),
    f = vec2(a.cos(), a.sin()).mul(r);
  let d: F = f.y.sub(0.035).max(f.x.sub(1));
  for (let k = 1; k < 4; k += 1) {
    const at = float(0.22 + 0.21 * k).add(own.mul(0.05)),
      reach = float((0.4 - 0.09 * k) * 0.7).add(
        own
          .mul(7 * k)
          .fract()
          .mul(0.6 * (0.4 - 0.09 * k)),
      ),
      g0 = f.sub(vec2(at, 0)),
      g = vec2(g0.x.mul(0.5).add(g0.y.mul(0.866)), g0.y.mul(0.5).sub(g0.x.mul(0.866)));
    d = min(
      d,
      g.y
        .abs()
        .sub(0.03)
        .max(g.x.negate().max(g.x.sub(reach))),
    );
  }
  return min(d, r.sub(0.16).abs().sub(0.025));
};
export const snow = (p: V2, t: F): V3 => {
  let c: V3 = mix(vec3(0.03, 0.16, 0.42), vec3(0.008, 0.02, 0.13), p.y.div(45).clamp(0, 1)).mul(
    fbm(p.mul(0.09).add(t.mul(0.03)))
      .mul(0.6)
      .add(0.7),
  );
  const frost = smoothstep(0, 26, t).mul(15),
    edge = p.y.min(p.y.sub(21).abs().add(2)).min(float(74).sub(p.x.abs())),
    web = n2(p.mul(1.2))
      .mul(4)
      .add(n2(p.mul(3.6)).mul(2.4));
  c = c.add(
    vec3(0.55, 0.85, 1)
      .mul(smoothstep(1.5, -1.5, edge.add(web).sub(frost.mul(0.55))))
      .mul(n2(p.mul(5).add(3)).pow(3).mul(0.5).add(0.22)),
  );
  for (let k = 0; k < 3; k += 1) {
    const q = float(k),
      size = float(11).sub(q.mul(3.2)),
      g = p
        .add(vec2(t.mul(0.35).add(q.mul(2)).add(p.y.mul(0.05)).sin().mul(1.4), t.mul(q.mul(0.5).add(1.1))))
        .div(size),
      cell = g.floor(),
      own = h2(cell.add(q.mul(31))),
      raw = g
        .fract()
        .sub(0.5)
        .sub(
          vec2(h2(cell.add(1)), h2(cell.add(2)))
            .sub(0.5)
            .mul(0.25),
        ),
      f = spin(raw, t.mul(own.sub(0.7)).mul(0.9).add(own.mul(9))).mul(2.9),
      d = crystal(f, own),
      add = smoothstep(0.03, -0.02, d)
        .mul(0.95)
        .add(d.max(0).mul(-8).exp().mul(0.14))
        .mul(own.greaterThan(0.4).select(float(1), float(0)));
    c = c.add(vec3(0.75, 0.93, 1).mul(add));
  }
  const g = vec2(p.x.add(p.y.mul(0.3).add(t).sin().mul(0.5)), p.y.add(t.mul(4))).div(1.5),
    cell = g.floor(),
    speck = step(0.6, h2(cell))
      .mul(
        smoothstep(
          0.16,
          0.05,
          g
            .fract()
            .sub(0.5)
            .sub(
              vec2(h2(cell.add(4)), h2(cell.add(8)))
                .sub(0.5)
                .mul(0.6),
            )
            .length(),
        ),
      )
      .mul(0.8);
  return c.add(vec3(0.9, 0.97, 1).mul(speck)).mul(smoothstep(0, 2, t));
};
export const dyeOf = (n: F): V3 => {
  const k = h1(n).mul(5).floor();
  return k
    .lessThan(1)
    .select(
      vec3(1, 0.06, 0.03),
      k
        .lessThan(2)
        .select(
          vec3(0.05, 0.85, 0.12),
          k.lessThan(3).select(vec3(0.08, 0.28, 1), k.lessThan(4).select(vec3(1, 0.55, 0.05), vec3(0.95, 0.12, 0.75))),
        ),
    );
};
export const line = (p: V2, foot: number, t: F, n: number, wide: number): V3 => {
  const u = p.x.div(wide).fract(),
    y = float(foot).sub(u.mul(u.oneMinus()).mul(7));
  let c: V3 = vec3(0);
  for (let s = -1; s < 2; s += 1) {
    const b = p.x.div(1.25).floor().add(s),
      x = b.add(0.5).mul(1.25),
      v = x.div(wide).fract(),
      own = b.add(n * 57),
      q = p.sub(vec2(x, float(foot).sub(v.mul(v.oneMinus()).mul(7)).sub(0.45))),
      on = smoothstep(
        -0.2,
        0.3,
        t
          .mul(2.4)
          .add(h1(own.add(2)).mul(6.28))
          .add(step(16, t).mul(x.mul(0.4).sub(t.mul(5))))
          .sin(),
      )
        .mul(0.75)
        .add(0.25),
      r = q.mul(vec2(1.35, 1)).length();
    c = c.add(
      dyeOf(own)
        .mul(on)
        .mul(smoothstep(0.42, 0.3, r).mul(1.5).add(r.mul(-1.7).exp().mul(0.3))),
    );
  }
  const body = c.add(vec3(0.02, 0.05, 0.02).mul(smoothstep(0.12, 0.04, p.y.sub(y).abs())));
  return p.y.sub(y).abs().greaterThan(2.2).select(vec3(0), body);
};
export const bulbs = (p: V2, t: F): V3 => {
  const drawn = smoothstep(0, 10, t).mul(84),
    base = mix(vec3(0.11, 0.012, 0.014), vec3(0.012, 0.065, 0.02), smoothstep(-0.2, 0.2, p.x.mul(0.147).sin())).mul(
      t.mul(0.8).sin().mul(0.3).add(0.7),
    ),
    up = p.y.sub(20).div(72),
    wideTree = float(5.9).mul(float(1).sub(up.mul(6).fract().mul(0.62))),
    tree = smoothstep(wideTree.add(0.3), wideTree.sub(0.3), p.x.abs()),
    g = vec2(p.x, p.y.add(p.x.mul(0.35))).div(1.9),
    cell = g.floor(),
    r = g.fract().sub(0.5).length(),
    blink = smoothstep(0, 0.5, t.mul(2.2).add(h2(cell).mul(6.28)).sin())
      .mul(0.7)
      .add(0.3),
    s = p.sub(vec2(0, 84)),
    a = atan(s.x, s.y),
    star = s.length().sub(1.9).sub(a.mul(2.5).cos().abs().pow(3).mul(1.6));
  let capped: V3 = mix(
    vec3(0.008, 0.02, 0.06),
    vec3(0.015, 0.2, 0.045).mul(
      n2(p.mul(vec2(3, 1.2)))
        .mul(0.7)
        .add(0.6),
    ),
    tree,
  )
    .add(
      tree
        .mul(step(0.35, h2(cell.add(5))))
        .mul(dyeOf(h2(cell).mul(90)))
        .mul(blink)
        .mul(smoothstep(0.24, 0.14, r).mul(1.6).add(r.mul(-5).exp().mul(0.3))),
    )
    .add(vec3(1, 0.8, 0.35).mul(smoothstep(0.2, -0.2, star).mul(1.4).add(star.max(0).mul(-0.45).exp().mul(0.5))))
    .mul(smoothstep(0, 3, t));
  const lightsLine = line(p, 8.6, t, 1, 10.7)
    .add(line(p.add(vec2(5, 0)), 14.6, t, 2, 10.7))
    .add(line(p, 21, t, 3, 10.7))
    .add(line(p.add(vec2(3, 0)), 26.5, t, 4, 10.7))
    .mul(p.x.abs().lessThan(drawn).select(float(1), float(0)));
  return tower(p).greaterThan(0.5).select(capped, base.add(lightsLine));
};
export const art = (c: V2): F => {
  const y = c.y.mod(48);
  let out: F = float(0);
  const band = y
    .lessThan(2)
    .or(y.greaterThan(16).and(y.lessThan(18)))
    .or(y.greaterThan(30).and(y.lessThan(32)));
  out = band.select(c.x.add(y.floor()).mod(4).lessThan(2).select(float(1), float(0)), out);
  const mid = y.greaterThan(3).and(y.lessThan(16)),
    k = y.sub(4),
    x = c.x.mod(18).sub(9).abs(),
    second = k
      .lessThan(2)
      .select(step(x, 0.9), step(x, float(7).sub(k.sub(2).mod(4).mul(1.6)).sub(k.sub(2).div(4).floor().mul(1.5))));
  out = mid.select(second, out);
  const animal = y.greaterThan(18).and(y.lessThan(30)),
    q = vec2(c.x.mod(22).sub(11), y.sub(18.5)),
    body = step(q.x.abs(), 4.5).mul(step(4, q.y)).mul(step(q.y, 7)),
    legs = step(q.y, 4).mul(step(q.x.abs().sub(4).abs(), 0.6).add(step(q.x.abs().sub(2.5).abs(), 0.6))),
    neck = step(q.x.sub(5.5).abs(), 1.1).mul(step(5, q.y)).mul(step(q.y, 9)),
    head = step(q.x.sub(7).abs(), 1.6).mul(step(7.6, q.y)).mul(step(q.y, 9.4)),
    horn = step(9.4, q.y)
      .mul(step(q.y, 11.6))
      .mul(step(q.x.abs().sub(5.6).abs().sub(1.4).sub(q.y.sub(9.4).mul(0.5)).abs(), 0.65));
  out = animal.select(body.add(legs).add(neck).add(head).add(horn).clamp(0, 1), out);
  const edge = y.greaterThan(33),
    eq = vec2(c.x.add(8).mod(16).sub(8), y.sub(40)).abs(),
    crossMark = min(eq.x, eq.y)
      .lessThan(0.8)
      .and(eq.x.max(eq.y).lessThan(6.5))
      .or(eq.x.sub(eq.y).abs().lessThan(0.9).and(eq.x.max(eq.y).lessThan(4.6)));
  return edge.select(crossMark.select(float(1), float(0)), out);
};
export const knit = (p: V2, t: F): V3 => {
  const size = float(0.46),
    on = t.mul(5.2),
    cap = tower(p).greaterThan(0.5),
    g = p.div(vec2(size.mul(1.15), size)),
    k = g.floor(),
    fr = g.fract().sub(0.5),
    made = p.y
      .lessThan(24)
      .select(step(p.y.mul(1.6).add(p.x.mul(0.2).add(t).sin().mul(1.6)), on), step(p.y.mul(0.9), on)),
    slant = fr.x.abs().mul(1.2),
    v = fr.y.add(0.5).sub(slant).add(1).fract(),
    yarn = float(0.45)
      .add(v.mul(3.14159).sin().mul(0.75))
      .mul(smoothstep(0.52, 0.4, fr.x.abs()))
      .mul(smoothstep(0, 0.1, fr.x.abs())),
    fuzz = n2(p.mul(9)).mul(0.3).add(0.85),
    RED = vec3(0.7, 0.02, 0.025),
    CREAM = vec3(0.95, 0.88, 0.72),
    GREEN = vec3(0.02, 0.22, 0.1),
    ground = cap.select(
      p.y.div(6).floor().mod(2).lessThan(1).select(RED, CREAM),
      k.y.add(0.5).mod(96).lessThan(48).select(RED, GREEN),
    ),
    mixed = cap.select(ground, mix(ground, CREAM, art(k))),
    high = cap.and(p.y.greaterThan(80)),
    top = high.select(CREAM.mul(n2(p.mul(2.5)).mul(0.5).add(0.7)), mixed),
    row = p.y.lessThan(24).select(on.sub(p.y.mul(1.6)).sub(p.x.mul(0.2).add(t).sin().mul(1.6)), on.sub(p.y.mul(0.9)));
  return top
    .mul(yarn)
    .mul(fuzz)
    .mul(made)
    .add(vec3(1, 0.8, 0.4).mul(row.abs().mul(-1.1).exp()).mul(0.9).mul(step(row, 1)).mul(step(0.2, p.y)));
};
