import { atan, float, mix, smoothstep, step, vec2, vec3 } from "three/tsl";
import { type F, fbm, h1, h2, leaf, n2, row, spin, stars, tower, type V2, type V3 } from "./show-helpers.ts";
import { bulbs, knit, snow } from "./winter-show.ts";

const arches = (p: V2, t: F): V3 => {
  const wave = p.x.mul(0.05).sub(t.mul(0.7)).add(p.y.mul(0.06)).sin().mul(0.5).add(0.5),
    warm = mix(vec3(1, 0.52, 0.14), vec3(0.16, 0.75, 1), smoothstep(0.35, 0.75, wave).mul(smoothstep(9, 16, t))),
    c = mix(vec3(0.02, 0.012, 0.075), vec3(0.055, 0.012, 0.1), wave).mul(smoothstep(0, 3, t)),
    cap = p.y.sub(20).div(11).floor(),
    plain = row(p, t, { foot: 1, every: 6.4, w: 2.3, h: 2.6, late: 0.6 })
      .add(row(p, t, { foot: 8.6, every: 3.2, w: 1.1, h: 2.2, late: 3 }))
      .add(row(p, t, { foot: 14.6, every: 3.2, w: 1.1, h: 2, late: 5 }))
      .add(row(p, t, { foot: 20.6, every: 6.4, w: 1.5, h: 1.2, late: 7 })),
    tall = row(vec2(p.x, p.y.sub(20).sub(cap.mul(11))), t, {
      foot: 0.6,
      every: 3.6,
      w: 1.3,
      h: 5.4,
      late: cap.mul(0.9).add(5),
    }).mul(1.2);
  let g: F = tower(p).greaterThan(0.5).select(tall, plain);
  const ys = [0.6, 8, 14, 20];
  for (let k = 0; k < 4; k += 1)
    g = g.add(
      p.y
        .sub(ys[k])
        .abs()
        .mul(-6)
        .exp()
        .mul(
          smoothstep(
            0,
            1,
            t
              .mul(26)
              .sub(p.x.abs())
              .sub(k * 20),
          ),
        )
        .mul(0.7),
    );
  g = g.min(1.5);
  const lit = step(0.55, h2(vec2(p.x.div(3.2).add(0.5).floor(), p.y.div(6.2).floor().add(t.mul(0.5).floor())))).mul(
      smoothstep(18, 22, t),
    ),
    q = vec2(p.x.sub(p.x.div(3.2).add(0.5).floor().mul(3.2)), p.y.mod(6.2).sub(3.1)),
    corner = vec3(warm.z, warm.x, warm.y);
  return c.add(
    warm
      .mul(warm)
      .mul(g)
      .mul(1.15)
      .add(
        corner
          .mul(lit)
          .mul(smoothstep(1, 0.4, q.x.abs()))
          .mul(smoothstep(2, 1.2, q.y.abs()))
          .mul(0.75),
      ),
  );
};
const aurora = (p: V2, t: F): V3 => {
  let c: V3 = mix(vec3(0.004, 0.02, 0.05), vec3(0.01, 0.008, 0.045), p.y.div(60).clamp(0, 1)).add(stars(p, t).mul(0.9));
  for (let k = 0; k < 3; k += 1) {
    const q = float(k),
      x = p.x.mul(0.028).add(q.mul(3.7)),
      sway = fbm(vec2(x.mul(1.3).add(t.mul(0.045).mul(q.add(1))), q.mul(11).add(t.mul(0.05)))).mul(2.6),
      low = float(3)
        .add(n2(vec2(x.mul(1.6).sub(t.mul(0.07)), q.mul(5))).mul(8))
        .add(q.mul(3)),
      up = p.y.sub(low),
      rays = float(0.35).add(
        n2(vec2(p.x.add(sway.mul(16)).mul(0.55).add(t.mul(0.6)), q.mul(3).add(t.mul(0.15)))).mul(0.65),
      ),
      veil = smoothstep(0, 1.6, up).mul(up.max(0).negate().div(rays.mul(26).add(13)).exp()),
      much = smoothstep(0.35, 0.7, n2(vec2(x.mul(0.9).add(sway.mul(0.4)), t.mul(0.06).add(q.mul(9))))),
      hue = mix(vec3(0.05, 0.55, 0.95), vec3(0.75, 0.12, 0.85), q.mul(0.5));
    c = c.add(
      mix(vec3(0.05, 1, 0.42), hue, up.div(24).add(q.mul(0.16)).clamp(0, 1))
        .mul(veil)
        .mul(rays)
        .mul(much)
        .mul(1.25),
    );
  }
  return c.mul(smoothstep(0, 2.5, t));
};
const level = (x: F, t: F): F =>
  float(-2)
    .add(smoothstep(0, 12, t).mul(21))
    .add(x.mul(0.17).add(t.mul(1.3)).sin().mul(0.55))
    .add(x.mul(0.41).sub(t.mul(1.9)).sin().mul(0.3));
const fish = (q: V2, t: F): F => {
  const y = q.y.add(
      q.x
        .mul(2.2)
        .add(t.mul(7))
        .sin()
        .mul(0.13)
        .mul(smoothstep(0.4, -1.2, q.x)),
    ),
    at = vec2(q.x, y),
    body = at.mul(vec2(0.72, 2.1)).length().sub(0.8),
    f = at.sub(vec2(-1.35, 0)),
    fin = f.y
      .abs()
      .sub(0.1)
      .add(f.x.mul(0.75))
      .max(f.x.sub(0.35).max(f.x.negate().sub(0.62)));
  return body.min(fin);
};
const boat = (p: V2, t: F, sky: V3): V3 => {
  const fall = n2(vec2(p.x.mul(2.4), p.y.mul(0.22).add(t.mul(2.6))))
      .mul(0.7)
      .add(n2(vec2(p.x.mul(5), p.y.mul(0.5).add(t.mul(4)))).mul(0.5)),
    on = smoothstep(9, 13, t.sub(float(92).sub(p.y).mul(0.03))),
    roofed = mix(sky, mix(vec3(0.02, 0.18, 0.34), vec3(0.75, 0.95, 1), smoothstep(0.45, 0.95, fall)), on),
    x = float(-92).add(t.mul(5.4)),
    y = level(x, t),
    q = p.sub(vec2(x, y.add(0.3))).div(2.1),
    hull = q.x
      .abs()
      .sub(4.3)
      .max(
        q.y
          .sub(0.55)
          .sub(q.x.mul(q.x).mul(0.045 * 0.55))
          .max(q.y.negate().sub(0.4)),
      ),
    a = q.sub(vec2(1.3, 1)),
    b = q.sub(vec2(-1.7, 1)),
    men0 = a
      .sub(vec2(0, 1.25))
      .length()
      .sub(0.36)
      .min(b.sub(vec2(0, 1.25)).length().sub(0.36)),
    men1 = a
      .mul(vec2(1.4, 0.75))
      .length()
      .sub(0.6)
      .min(b.mul(vec2(1.4, 0.75)).length().sub(0.6)),
    r = t.mul(2.6).sin().mul(0.5),
    s = spin(a.sub(vec2(0.8, 0.5)), r),
    s2 = spin(b.sub(vec2(0.8, 0.5)), r),
    men = men0
      .min(men1)
      .min(s.x.abs().sub(0.07).max(s.y.abs().sub(1.5)))
      .min(s2.x.abs().sub(0.07).max(s2.y.abs().sub(1.5)));
  return mix(
    mix(roofed, vec3(1, 0.36, 0.06), smoothstep(0.12, -0.06, hull)),
    vec3(1, 0.86, 0.6),
    smoothstep(0.1, -0.06, men).mul(step(0.12, hull)),
  );
};
const river = (p: V2, t: F): V3 => {
  const top = level(p.x, t),
    under = top.sub(p.y),
    sky = mix(vec3(0.3, 0.1, 0.16), vec3(0.03, 0.03, 0.14), p.y.sub(12).div(50).clamp(0, 1))
      .mul(0.8)
      .add(
        stars(p, t)
          .mul(0.4)
          .mul(smoothstep(30, 60, p.y)),
      ),
    deep = boat(p, t, sky),
    w = p.mul(0.28).add(vec2(t.mul(0.16), 0)),
    a2 = n2(w.add(n2(w.mul(1.7).add(t.mul(0.3))).mul(1.4))),
    net = float(1).sub(a2.mul(2).sub(1).abs()).pow(7),
    base = mix(vec3(0.02, 0.42, 0.62), vec3(0.004, 0.05, 0.19), under.div(20).clamp(0, 1))
      .add(vec3(0.35, 0.9, 1).mul(net).mul(0.55).mul(under.mul(-0.06).exp()))
      .add(vec3(0.8, 1, 1).mul(smoothstep(0.35, 0, under)));
  let water: V3 = base;
  for (let k = 0; k < 9; k += 1) {
    const qk = float(k),
      way = k % 3 === 0 ? -1 : 1,
      size = float(2.2).add(h1(qk.add(2)).mul(2.2)),
      at = vec2(
        float(way).mul(
          t
            .mul(h1(qk).mul(2.5).add(3))
            .add(h1(qk.add(5)).mul(200))
            .mod(200)
            .sub(100),
        ),
        float(2.5)
          .add(h1(qk.add(8)).mul(12))
          .add(t.mul(0.7).add(qk).sin().mul(0.8)),
      ),
      f0 = p.sub(at).div(size),
      f = vec2(f0.x.mul(way), f0.y),
      inside = f.x.abs().lessThan(2.2).and(f.y.abs().lessThan(1)),
      dyeColor = mix(vec3(1, 0.42, 0.1), vec3(0.75, 0.95, 1), step(5, h1(qk.add(11)).mul(10))),
      show = smoothstep(0.08, -0.05, fish(f, t.add(qk.mul(2))))
        .mul(0.92)
        .mul(step(at.y.add(1), level(at.x, t)))
        .mul(inside.select(float(1), float(0)));
    water = mix(water, dyeColor, show);
  }
  return under.lessThan(0).select(deep, water);
};
const leaves = (p: V2, t: F): V3 => {
  const turns = smoothstep(4, 24, t.add(n2(p.mul(0.07)).sub(0.5).mul(6)).sub(p.y.mul(0.08))),
    light = fbm(p.mul(0.5).add(vec2(t.mul(0.12), 0))),
    dabs = n2(p.mul(1.5));
  let c: V3 = mix(
    mix(vec3(0.015, 0.16, 0.03), vec3(0.75, 0.36, 0.02), smoothstep(0, 0.5, turns)),
    vec3(0.62, 0.035, 0.015),
    smoothstep(0.45, 1, turns),
  )
    .mul(light.mul(1.1).add(0.25))
    .mul(dabs.mul(0.5).add(0.7));
  for (let k = 0; k < 3; k += 1) {
    const q = float(k),
      size = float(13.5).sub(q.mul(3.6)),
      falls = t.mul(q.mul(0.8).add(2.6)),
      g = vec2(p.x.add(p.y.mul(0.12).add(t.mul(0.6)).add(q).sin().mul(1.6)), p.y.add(falls)).div(size),
      cell = g.floor(),
      own = h2(cell.add(q.mul(17))),
      raw = g
        .fract()
        .sub(0.5)
        .sub(
          vec2(h2(cell.add(3)), h2(cell.add(6)))
            .sub(0.5)
            .mul(0.34),
        ),
      ang = t.mul(own.add(0.7)).add(own.mul(30)).sin().mul(1.3).add(own.mul(6.28)),
      f = spin(raw, ang),
      flip = float(0.55).add(t.mul(own.add(0.8)).add(own.mul(12)).cos().abs().mul(0.45)),
      d = leaf(vec2(f.x.div(flip), f.y).mul(1.5)),
      dye = mix(
        mix(vec3(1, 0.62, 0.05), vec3(1, 0.07, 0.03), turns.mul(1.2).sub(0.2).add(own.sub(0.7).mul(1.2)).clamp(0, 1)),
        vec3(0.25, 0.85, 0.12).add(vec3(0.75, -0.23, -0.07).mul(smoothstep(0.1, 0.45, turns))),
        smoothstep(0.1, 0.45, turns),
      );
    c = mix(c, dye.mul(flip.mul(0.5).add(0.75)), own.greaterThan(0.36).select(smoothstep(0.02, -0.02, d), float(0)));
  }
  return c.mul(smoothstep(0, 2, t));
};
const goose = (q: V2, beat: F): F => {
  const wing = q.y
      .sub(q.x.abs().mul(0.55).mul(beat))
      .add(q.x.mul(q.x).mul(0.16).mul(beat))
      .abs()
      .sub(float(1.35).sub(q.x.abs()).mul(0.13))
      .max(q.x.abs().sub(1.3)),
    tail = q.mul(vec2(1, 1.6)).length().sub(0.24);
  return wing.min(tail);
};
const wheat = (p: V2, t: F): V3 => {
  const down = t.div(36).clamp(0, 1),
    sun = vec2(0, float(62).sub(down.mul(44))),
    s = p.sub(sun).length(),
    base = mix(vec3(1, 0.36, 0.05), vec3(0.24, 0.05, 0.26), p.y.div(55).add(down.mul(0.35)).clamp(0, 1))
      .add(vec3(1, 0.62, 0.18).mul(smoothstep(9, 8.4, s).mul(1.1).add(s.sub(8).max(0).mul(-0.06).exp().mul(0.6))))
      .mul(
        fbm(vec2(p.x.mul(0.03).add(t.mul(0.02)), p.y.mul(0.35)))
          .mul(0.3)
          .add(0.8),
      );
  let c: V3 = base;
  for (let k = 0; k < 9; k += 1) {
    const q = k - 4,
      at = vec2(
        float(-105)
          .add(t.mul(7.4))
          .sub(Math.abs(q) * 5.4),
        float(16.4 + q * 1.7)
          .add(t.mul(0.5).sin().mul(0.8))
          .add(q > 0 ? -0.2 : 0),
      ),
      f = p.sub(at).div(1.9),
      inside = f.x.abs().lessThan(2).and(f.y.abs().lessThan(2));
    c = mix(
      c,
      vec3(0.012, 0.008, 0.02),
      smoothstep(
        0.07,
        -0.05,
        goose(
          f,
          t
            .mul(6)
            .add(q * 0.9)
            .sin(),
        ),
      ).mul(inside.select(float(1), float(0))),
    );
  }
  for (let k = 0; k < 3; k += 1) {
    const q = float(k),
      wind = p.x
        .mul(0.06)
        .sub(t.mul(1.1))
        .add(q)
        .sin()
        .mul(0.9)
        .add(p.x.mul(0.23).sub(t.mul(2)).sin().mul(0.4)),
      x = p.x.sub(wind.mul(p.y).mul(0.13)).div(q.mul(0.2).add(0.62)),
      cell = x.floor(),
      own = h2(vec2(cell, q)),
      tall = float(8.6).sub(q.mul(2.2)).mul(own.mul(0.3).add(0.78)),
      ear = tall.sub(2),
      f = x.fract().sub(0.5).abs(),
      w = p.y
        .greaterThan(ear)
        .select(
          p.y.sub(ear).div(2).clamp(0, 1).mul(3.14).sin().mul(0.36).mul(p.y.mul(13).sin().mul(0.25).add(0.75)),
          float(0.09),
        ),
      shade = mix(
        vec3(0.35, 0.13, 0.015),
        vec3(1, 0.66, 0.16),
        own.mul(0.65).add(0.35).mul(p.y.div(tall).mul(0.6).add(0.4)),
      ).mul(float(1).sub(q.mul(0.18)));
    c = mix(c, shade, smoothstep(w.add(0.05), w.sub(0.02), f).mul(p.y.lessThan(tall).select(float(1), float(0))));
  }
  return c.mul(0.95);
};
const flag = (p: V2, t: F): V3 => {
  const swell = p.x
      .mul(0.07)
      .sub(t.mul(1.7))
      .add(p.y.mul(0.05))
      .sin()
      .add(p.x.mul(0.16).sub(t.mul(2.6)).sub(p.y.mul(0.09)).sin().mul(0.5)),
    open = smoothstep(0, 4, t).mul(90),
    q = p.add(vec2(0, swell.mul(0.45))),
    RED = vec3(0.86, 0.015, 0.02),
    WHITE = vec3(0.92, 0.9, 0.86);
  let c: V3 = q.x.add(swell.mul(0.4)).abs().greaterThan(34).select(RED, WHITE);
  const k = p.y.sub(26).sub(t.mul(1.4)).div(9.5).floor(),
    y = p.y.sub(26).sub(t.mul(1.4)).sub(k.add(0.5).mul(9.5)),
    cap = mix(WHITE, RED, smoothstep(0.02, -0.02, leaf(vec2(p.x, y).div(8.4)))),
    side = mix(c, RED, smoothstep(0.015, -0.015, leaf(vec2(q.x, q.y.sub(10.6)).div(19))));
  c = tower(p).greaterThan(0.5).select(cap, side).mul(swell.mul(0.24).add(0.62));
  const end = smoothstep(22, 25, t);
  for (let k2 = 0; k2 < 7; k2 += 1) {
    const n = float(k2),
      beat = t.mul(0.55).add(h1(n)),
      w = beat.floor(),
      age = beat.fract(),
      at = k2 === 0 ? vec2(0, 62) : vec2(h1(n.mul(3.1).add(w)).sub(0.5).mul(140), h1(n.mul(5.7).add(w)).mul(11).add(7)),
      d = p.sub(at),
      r = d.length(),
      a = atan(d.y, d.x),
      ray = a.mul(18).cos().mul(0.5).add(0.5).pow(12),
      dye = mix(vec3(1, 0.75, 0.3), vec3(1, 0.2, 0.15), h1(n.add(w)));
    c = c.add(
      dye
        .mul(end)
        .mul(ray)
        .mul(r.sub(age.sqrt().mul(15)).abs().mul(-0.7).exp())
        .mul(float(1).sub(age))
        .mul(1.6),
    );
  }
  return p.x.abs().greaterThan(open).select(vec3(0), c);
};

const sceneOf: Record<string, (p: V2, t: F) => V3> = { arches, aurora, river, leaves, wheat, flag, snow, bulbs, knit };

export { sceneOf };
