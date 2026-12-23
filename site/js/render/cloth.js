import { float, fract, mix, select, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { hash, noise } from './tsl.js';

const line = (x, wide, soft = 0.0018) => float(1).sub(smoothstep(wide, wide + soft, x.abs()));
const inside = (x, a, b) => step(a, x).mul(step(x, b));
const dent = (c, amount) => float(1).sub(c.mul(amount));

function canvas(u, v) {
  const side = u.abs();
  const flap = line(side.sub(0.03), 0.0012).mul(0.5);
  const cord = line(v.sub(0.188), 0.004, 0.006).mul(0.45);
  const yoke = line(v.sub(0.43), 0.001).mul(0.4);
  const box = inside(side, 0.075, 0.2).mul(inside(v, -0.03, 0.13));
  const rim = box.mul(float(1).sub(inside(side, 0.0785, 0.1965).mul(inside(v, -0.0265, 0.1265))));
  const lid = box.mul(line(v.sub(0.078), 0.0012, 0.01));
  return dent(flap.add(cord).add(yoke).add(rim.mul(0.45)).add(lid.mul(0.5)), 1).max(0.35);
}

function quilt(u, v) {
  const across = fract(v.mul(16));
  const seam = float(1).sub(smoothstep(0, 0.16, across).mul(float(1).sub(smoothstep(0.84, 1, across))));
  const crease = noise(vec2(u.mul(46), v.mul(150)))
    .mul(seam)
    .mul(0.35);
  return dent(seam.mul(0.42).add(crease), 1);
}

function wool(u, v) {
  const side = u.abs();
  const lap = line(u.sub(0.072), 0.0012, 0.006).mul(step(v, 0.27)).mul(0.5);
  const row = fract(v.add(0.02).mul(8)).sub(0.5).div(8);
  const spot = vec2(side.sub(0.042), row).length();
  const button = float(1)
    .sub(smoothstep(0.0095, 0.0115, spot))
    .mul(inside(v, -0.09, 0.29));
  const slope = side.sub(v.sub(0.27).mul(0.42).add(0.012));
  const lapel = line(slope, 0.0014, 0.012)
    .mul(inside(v, 0.27, 0.5))
    .mul(0.6);
  return dent(lap.add(lapel), 1).mul(mix(float(1), float(0.3), button));
}

export function folds({ uv, is, made }) {
  const at = uv.mul(select(is('leg'), vec2(15, 7), select(made('quilt'), vec2(34, 20), vec2(11, 4.5)))).toVar();
  const deep = select(
    is('coat').or(is('leg')),
    select(made('wool'), float(0.5), select(made('quilt'), float(0.5), float(0.9))),
    float(0),
  );
  const [here, step] = [noise(at).toVar(), 0.16];
  const [across, along] = [noise(at.add(vec2(step, 0))).sub(here), noise(at.add(vec2(0, step))).sub(here)];
  return vec2(across, along).mul(deep).div(step).mul(0.42);
}

function blocks({ uv, made, cut }) {
  const [u, v] = [uv.x, uv.y];
  const sleeve = v.lessThan(-0.42);
  const high = select(sleeve, v.lessThan(select(made('quilt'), float(-0.72), float(-0.87))), v.greaterThan(0.395));
  const side = select(sleeve, u.abs().greaterThan(0.09), u.abs().greaterThan(0.19));
  const blotch = noise(uv.mul(vec2(30, 17))).greaterThan(0.56);
  return cut('coat', 'yoke').and(high).or(cut('coat', 'sides').and(side)).or(cut('coat', 'blotches').and(blotch));
}

function knitted({ uv, cut }) {
  const v = uv.y;
  const stripe = fract(v.mul(19)).greaterThan(0.52);
  const band = inside(v, 0.05, 0.1).greaterThan(0.5);
  return cut('hat', 'stripes')
    .and(stripe)
    .or(cut('hat', 'band').and(band))
    .or(cut('hat', 'flecks').and(noise(uv.mul(170)).greaterThan(0.62)));
}

export function sewn({ ink, second, uv, shade, is, made, cut: pattern }) {
  const [u, v] = [uv.x, uv.y];
  const grain = hash(uv.mul(1450).floor());
  const mottle = noise(uv.mul(9));
  const sleeve = step(v, -0.42);
  const body = float(1).sub(sleeve);
  const cut = select(made('quilt'), quilt(u, v), select(made('wool'), wool(u, v), canvas(u, v)));
  const arm = select(made('quilt'), quilt(u, v), float(1));
  const zip = made('quilt')
    .and(is('coat'))
    .toFloat()
    .mul(line(u, 0.006, 0.001))
    .mul(body);
  const specks = made('wool')
    .toFloat()
    .mul(noise(uv.mul(420)).sub(0.5))
    .mul(0.3);
  const coat = select(blocks({ uv, made, cut: pattern }), second, ink)
    .mul(mix(cut, arm, sleeve))
    .mul(mottle.mul(0.22).add(0.89).add(specks))
    .mul(mix(float(1), float(0.25), zip));
  const hair = noise(uv.mul(vec2(260, 210)))
    .mul(0.8)
    .add(grain.mul(0.3))
    .add(0.42);
  const rib = sin(u.mul(520)).mul(0.5).add(0.5);
  const yarn = select(is('hat').and(knitted({ uv, cut: pattern })), second, ink);
  const knit = yarn.mul(rib.mul(0.42).add(0.66)).mul(sin(v.mul(620)).mul(0.08).add(0.96));
  const stripes = step(0.62, fract(v.mul(9)));
  const fringe = step(v, 0.045)
    .mul(step(0.55, fract(u.mul(95))))
    .mul(0.6);
  const scarf = mix(ink, mix(ink.mul(0.45), vec3(0.62, 0.58, 0.5), 0.35), stripes.mul(0.75))
    .mul(rib.mul(0.2).add(0.84))
    .mul(float(1).sub(fringe));
  const laces = inside(u.abs(), 0, 0.022)
    .mul(inside(v, -0.81, -0.69))
    .mul(step(0.6, fract(v.mul(62))));
  const boot = mix(ink.mul(mottle.mul(0.4).add(0.8)), vec3(0.5, 0.46, 0.38), laces.mul(0.7));
  const plain = ink.mul(mottle.mul(0.24).add(0.88));
  const colour = select(
    is('coat'),
    coat,
    select(
      is('fur'),
      ink.mul(hair),
      select(
        is('hat').or(is('trim')),
        knit,
        select(is('scarf'), scarf, select(is('shoe'), boot, select(is('dark'), ink, plain))),
      ),
    ),
  );
  const satin = made('quilt').and(is('coat').or(is('leg')));
  const rough = select(satin, float(0.52), select(is('shoe'), float(0.6), float(0.9)));
  return { colour: colour.mul(shade.mul(0.75).add(0.25)), rough };
}
