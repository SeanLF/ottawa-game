import {
  attribute,
  cameraPosition,
  Fn,
  float,
  floor,
  fract,
  If,
  length,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  select,
  smoothstep,
  time,
  transformNormalToView,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { wetGround } from './shallows.js';
import { hash, noise, rgb } from './tsl.js';
import { uSnow } from './uniforms.js';

const RIVER = -2;
const COVER = { still: 1.5, fall: 3 };
const DEEP = 9;
const LEDGES = 29;
const GLASS = { from: 0, to: 4.5 };

const slopeOf = Fn(([p]) => {
  const i = floor(p).toVar();
  const f = fract(p).toVar();
  const u = f.mul(f).mul(float(3).sub(f.mul(2)));
  const a = hash(i).toVar();
  const b = hash(i.add(vec2(1, 0))).toVar();
  const c = hash(i.add(vec2(0, 1))).toVar();
  const d = hash(i.add(vec2(1, 1)));
  const twist = a.sub(b).sub(c).add(d);
  return f
    .mul(float(1).sub(f))
    .mul(6)
    .mul(vec2(b.sub(a), c.sub(a)).add(u.yx.mul(twist)));
});

const turned = (p, angle) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)));
};

const waves = (xz, { angle, size, tall, pace }) =>
  turned(
    slopeOf(
      turned(xz, angle)
        .div(size)
        .add(vec2(time.mul(pace), 0)),
    ),
    -angle,
  ).mul(tall / size);

const RIPPLES = { angle: 0.5, size: 0.9, tall: 0.03, pace: 0.55 };
const CHOP = { angle: 1.9, size: 3.7, tall: 0.12, pace: 0.19 };
const SWELL = { angle: 2.7, size: 23, tall: 0.42, pace: 0.03 };

const fades = (from, to, v) => float(1).sub(smoothstep(from, to, v));

const curtainOf = Fn(([run, fall]) => {
  const streak = noise(vec2(run.x.mul(0.8), run.y.mul(0.1).sub(time.mul(1.1))));
  const thin = noise(vec2(run.x.mul(3.1), run.y.mul(0.24).sub(time.mul(2.3))));
  const glassy = mix(float(0.5), float(0.1), smoothstep(GLASS.from, GLASS.to, run.y));
  return smoothstep(glassy, glassy.add(0.34), streak.mul(0.55).add(thin.mul(0.45))).mul(smoothstep(0.1, 0.5, fall));
});

const laceOf = Fn(([p]) => {
  const bent = p
    .add(
      vec2(noise(p.mul(0.8)), noise(p.mul(0.8).add(31)))
        .sub(0.5)
        .mul(1.1),
    )
    .toVar();
  const wide = noise(bent).sub(0.5).abs().mul(2.5);
  const fine = noise(bent.mul(2.3).add(9)).sub(0.5).abs().mul(2).add(0.1);
  return float(1).sub(min(wide, fine));
});

const poolFoam = Fn(([run, churn, far]) => {
  const lumps = noise(vec2(run.x.mul(0.11), run.y.mul(0.06).sub(time.mul(0.03))))
    .mul(0.65)
    .add(noise(vec2(run.x.mul(0.37), run.y.mul(0.21).sub(time.mul(0.09)))).mul(0.35));
  const thick = churn.mul(lumps.mul(1.3).add(0.35)).toVar();
  const bubbles = noise(vec2(run.x.mul(2.3), run.y.mul(1.6).sub(time.mul(0.7))))
    .sub(0.5)
    .toVar();
  const lace = laceOf(vec2(run.x.mul(0.75), run.y.mul(0.42).sub(time.mul(0.2)))).add(bubbles.mul(0.25));
  const body = smoothstep(0.62, 1.05, thick.add(bubbles.mul(0.35))).mul(0.95);
  const near = max(
    body,
    smoothstep(0.72, 0.98, lace)
      .mul(smoothstep(0.12, 0.6, thick))
      .mul(0.8),
  );
  return mix(near, smoothstep(0.35, 1.15, thick).mul(0.8), far);
});

const riffle = Fn(([run, far]) => {
  const bend = noise(vec2(run.x.mul(0.017), 3.7))
    .mul(30)
    .add(noise(vec2(run.x.mul(0.11), 9.1)).mul(5))
    .add(noise(vec2(run.x.mul(0.5), 2.3)).mul(1.2));
  const at = run.y.add(bend).div(LEDGES).toVar();
  const ledge = floor(at).toVar();
  const past = fract(at)
    .sub(hash(vec2(ledge, 13)).mul(0.3).add(0.12))
    .mul(LEDGES)
    .toVar();
  const breaks = smoothstep(0.42, 0.7, noise(vec2(run.x.mul(0.045).add(ledge.mul(17.3)), ledge.mul(3.1))));
  const reach = noise(vec2(run.x.mul(0.13).add(ledge.mul(5.1)), ledge.mul(2.7)))
    .mul(9)
    .add(4);
  const dashes = noise(vec2(run.x.mul(0.42).add(ledge.mul(3.3)), run.y.mul(1.5).sub(time.mul(0.35))))
    .mul(0.62)
    .add(noise(vec2(run.x.mul(1.4), run.y.mul(2.1).sub(time.mul(1.7)))).mul(0.38));
  const crest = smoothstep(-0.9, 0, past).mul(fades(0.4, 1.9, past));
  const rare = float(0.74).sub(crest.mul(0.24));
  const near = smoothstep(-1.6, 0.2, past)
    .mul(fades(0.6, reach, past))
    .mul(smoothstep(rare, rare.add(0.16), dashes));
  const blurred = smoothstep(-3, 0, past)
    .mul(fades(0, 9, past))
    .mul(0.045);
  return mix(near, blurred, far).mul(breaks);
});

export function waterMaterial(shoreOf) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  const white = varying(attribute('white', 'vec3'));
  const [fall, churn, ledges] = [white.x, white.y, white.z];
  const run = varying(attribute('run', 'vec2'));
  const base = varying(attribute('normal', 'vec3'));
  const xz = positionWorld.xz;
  const away = length(positionWorld.sub(cameraPosition));
  const seen = shoreOf(xz).toVar();
  const falling = fall.add(churn).greaterThan(0.3);
  const inland = varying(positionGeometry.y)
    .lessThan(RIVER)
    .and(seen.x.greaterThan(select(falling, float(COVER.fall), float(COVER.still))));
  m.maskNode = inland.not();
  const off = seen.x.negate().max(0).add(seen.z.mul(DEEP)).toVar();
  const rushing = max(max(fall, churn), ledges);
  const ice = uSnow.mul(float(1).sub(smoothstep(0.02, 0.2, rushing)));

  const breeze = smoothstep(0.3, 0.72, noise(turned(xz, 0.6).mul(vec2(0.0042, 0.013)).add(time.mul(0.004)))).toVar();
  const lee = smoothstep(0, 9, off).mul(0.75).add(0.25);
  const wind = breeze.mul(0.75).add(0.35).mul(lee).mul(float(1).sub(ice));
  const lean = Fn(() => {
    const sum = waves(xz, SWELL)
      .mul(float(1).sub(smoothstep(1500, 6000, away)))
      .toVar();
    If(away.lessThan(1300), () => {
      const nearer = float(1).sub(smoothstep(300, 1300, away));
      sum.addAssign(
        waves(xz, CHOP)
          .mul(nearer)
          .mul(ledges.mul(1.4).add(churn.mul(3)).add(1)),
      );
    });
    If(away.lessThan(220), () => {
      sum.addAssign(waves(xz, RIPPLES).mul(float(1).sub(smoothstep(50, 220, away))));
    });
    If(fall.greaterThan(0.02), () => {
      sum.addAssign(
        noise(vec2(run.x.mul(1.3), run.y.mul(0.22).sub(time.mul(1.5))))
          .sub(0.5)
          .mul(fall)
          .mul(0.7),
      );
    });
    return sum;
  })();
  m.normalNode = transformNormalToView(
    normalize(base.add(vec3(lean.x.negate(), 0, lean.y.negate()).mul(max(wind, rushing)))),
  );

  const foam = Fn(() => {
    const out = float(0).toVar();
    If(ledges.greaterThan(0.01), () => {
      out.assign(riffle(run, smoothstep(700, 1700, away)).mul(ledges));
    });
    If(churn.greaterThan(0.01), () => {
      out.assign(max(out, poolFoam(run, churn, smoothstep(900, 2600, away))));
    });
    If(fall.greaterThan(0.01), () => {
      out.assign(max(out, curtainOf(run, fall)));
    });
    return out;
  })().toVar();

  m.colorNode = Fn(() => {
    const shoal = noise(xz.mul(0.031))
      .sub(0.42)
      .mul(smoothstep(1, 9, off))
      .mul(8);
    const reach = off.sub(shoal).max(0);
    const channel = mix(rgb('#223734'), rgb('#33483d'), noise(xz.mul(0.0021)).mul(0.65).add(breeze.mul(0.35)));
    const silt = mix(rgb('#2d3526'), rgb('#5d5a3f'), seen.y);
    const shelf = mix(silt, channel, smoothstep(0.4, mix(float(6), float(14), seen.y), reach));
    const still = mix(wetGround(xz, seen.y).mul(0.62), shelf, smoothstep(0, 1.8, off));
    const thin = mix(still, rgb('#5d8078'), max(fall.mul(0.85), churn.mul(0.3)));
    const frozen = mix(
      rgb('#b8cfdc'),
      rgb('#e8eff4'),
      smoothstep(0.35, 0.7, noise(xz.mul(0.012)).add(noise(xz.mul(0.11)).mul(0.3))),
    );
    return mix(mix(thin, vec3(0.8, 0.85, 0.86), foam), frozen, ice);
  })();
  const smoothness = mix(float(0.08), float(0.24), smoothstep(120, 2600, away)).add(breeze.mul(0.07));
  m.roughnessNode = mix(mix(smoothness, float(0.8), foam), float(0.5), ice);
  return m;
}
