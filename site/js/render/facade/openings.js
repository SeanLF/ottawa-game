import {
  abs,
  bool,
  float,
  floor,
  If,
  max,
  min,
  mix,
  mod,
  select,
  smoothstep,
  step,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { FACES, LINTELS, RHYTHMS, RULES, USES, WALLS, WINDOWS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uSnow } from '../uniforms.js';
import { cover, glow, inBox, lay, not, pulse, rnd } from './frame.js';
import { drawPane } from './glass.js';
import { unitIn } from './unit.js';

const SNOW = vec3(0.86, 0.9, 0.96);
const WOODEN = ['clapboard', 'board', 'timber'];
const RIBBON = ['strip', 'curtain', 'factory', 'slit'];

export function cellOf(lot, at) {
  const bySide = (name) =>
    select(
      at.side.lessThan(0.5),
      lot.num(`${name}0`),
      select(
        at.side.lessThan(1.5),
        lot.num(`${name}1`),
        select(at.side.lessThan(2.5), lot.num(`${name}2`), lot.num(`${name}3`)),
      ),
    ).toVar();
  const face = bySide('face');
  const isFace = (name) => step(abs(face.sub(FACES.indexOf(name))), 0.5).toVar();
  const court = isFace('court');
  const margin = min(lot.pier, at.w.mul(0.12)).toVar();
  const bays = bySide('bays');
  const bay = at.w.sub(margin.mul(2)).div(bays).toVar();
  const inner = at.u.sub(margin).toVar();
  const index = floor(inner.div(bay)).clamp(0, bays.sub(1)).toVar();
  const top = lot.num('floors').sub(1).toVar();
  const level = select(
    at.y.lessThan(lot.ground),
    0,
    min(floor(at.y.sub(lot.ground).div(lot.storey)).add(1), top),
  ).toVar();
  const base = lot.ground.add(level.sub(1).mul(lot.storey)).toVar();
  const odd = mod(bays, 2).toVar();
  const lone = step(bays.sub(1.5), index).mul(odd);
  const pairs = lot.on('rhythm').equal(RHYTHMS.indexOf('pairs'));
  const middle = lot.on('rhythm').equal(RHYTHMS.indexOf('middle'));
  const shift = select(pairs, not(mod(index, 2).mul(2)).mul(not(lone)).mul(RULES.PAIR_SHIFT).mul(bay), 0);
  const centred = step(abs(index.sub(bays.sub(1).mul(0.5))), 0.25).mul(odd);
  const scale = mix(1, RULES.COURT_SCALE, court).toVar();
  const wide = lot.holeWidth
    .mul(scale)
    .mul(select(middle, mix(1, RULES.MIDDLE_WIDTH, centred), 1))
    .toVar();
  const loggia = bySide('loggia');
  const x = inner.sub(index.add(0.5).mul(bay)).toVar();
  const front = isFace('front');
  const unit = unitIn(lot, at, { front, bays, bay, inner, index });
  const lived = select(lot.is('use', USES, 'home'), 1, 0);
  return {
    front,
    unit,
    stair: max(unit.isFlat, unit.isDoorBay.mul(lived)).mul(front).mul(step(1.5, top)).mul(step(0.5, level)).toVar(),
    party: isFace('party'),
    court,
    margin,
    bays,
    bay,
    inner,
    index,
    top,
    level,
    base,
    x,
    v: at.y.sub(base).toVar(),
    dx: x.sub(shift).toVar(),
    wide,
    high: lot.holeHeight.mul(scale).toVar(),
    open: step(0.5, loggia)
      .mul(step(0.5, level))
      .mul(step(mod(index, max(loggia, 1)), loggia.sub(1.5)))
      .toVar(),
    bySide,
  };
}

const split = (size, pitch) => max(floor(size.div(pitch).add(0.5)), 1);

function barsOf(lot, wide, high) {
  const is = (name) => lot.is('window', WINDOWS, name);
  const style = lot.on('bars');
  const some = (a, b, c, d) =>
    select(style.lessThan(0.5), a, select(style.lessThan(1.5), b, select(style.lessThan(2.5), c, d)));
  return select(
    is('sash'),
    vec4(some(1, 2, 3, 2), some(1, 1, 4, 2), 0.5, 0.011),
    select(
      is('casement'),
      vec4(split(wide, 0.75), some(1, 1, 3, 2), some(0, 0.72, 0, 0.74), 0.02),
      select(
        is('strip'),
        vec4(split(wide, 1.15), 1, some(0, 0.3, 0, 0), 0.024),
        select(
          is('slit'),
          vec4(1, 1, 0.24, 0.02),
          select(
            is('factory'),
            vec4(split(wide, 0.5), split(high, 0.42), 0, 0.014),
            select(
              is('curtain'),
              vec4(split(wide, 1.2), 1, some(0, 0.78, 0, 0.3), 0.022),
              vec4(split(wide, 0.11), 1, 0, 0.022),
            ),
          ),
        ),
      ),
    ),
  );
}

function litShare(cell, id, far) {
  const share = mix(0.55, 0.27, glow.late)
    .mul(mix(1, 0.8, cell.court))
    .toVar();
  const own = step(rnd(id.x.add(3.3), id.y.add(51.1)), share);
  return mix(max(own, cell.stair.mul(0.34)), share, far);
}

export function drawWindow(
  lot,
  at,
  s,
  cell,
  { amount, dx, v, wide, high, sill, frameColour, trim, kind, far, id, works = null },
) {
  const wooden = WOODEN.map((n) => kind.equal(uint(WALLS.indexOf(n)))).reduce((a, b) => a.or(b));
  const ribbon = works
    ? bool(true)
    : RIBBON.map((n) => lot.is('window', WINDOWS, n))
        .reduce((a, b) => a.or(b))
        .toVar();
  const lintel = (name) => lot.is('lintel', LINTELS, name).and(ribbon.not()).and(wooden.not());
  const y = v.sub(sill).toVar();
  const half = wide.mul(0.5).toVar();
  const near = not(far).toVar();
  const arch = select(lintel('arch'), min(wide.mul(0.16), 0.22), 0).toVar();
  const curve = dx.div(half).clamp(-1.3, 1.3);
  const top = high.sub(arch.mul(curve.mul(curve))).toVar();
  const fw = at.fw;
  const opening = inBox(dx, y, half.negate(), half, float(0), top, fw).toVar();
  const calm = not(smoothstep(0.06, 0.25, at.px)).toVar();
  const cast = mix(float(0.35), at.sunSlope.y.min(2.5), at.sunlit).toVar();

  const around = (out, up, down) =>
    inBox(dx, y, half.negate().sub(out), half.add(out), down.negate(), top.add(up), fw)
      .mul(not(opening))
      .mul(amount)
      .mul(near);
  const casing = around(float(0.11), float(0.15), float(0)).mul(select(wooden, 1, 0));
  lay(s, trim, casing, { rough: 0.7 });
  const stoneBlock = around(float(0.16), float(0.24), float(0))
    .mul(step(high, y))
    .mul(select(lintel('flat').or(lintel('hood')), 1, 0));
  lay(s, trim.mul(rnd(id.x, 9).mul(0.16).add(0.88)), stoneBlock, { rough: 0.9 });
  const ring = around(float(0.1), float(0.23), float(0))
    .mul(step(top, y))
    .mul(select(lintel('arch').or(lintel('soldier')), 1, 0));
  const wedge = pulse(dx.div(0.078), 0.08, 0.92, fw.x.div(0.078));
  lay(s, s.colour.mul(wedge.mul(0.5).add(0.42)), ring);
  const hood = inBox(dx, y, half.negate().sub(0.24), half.add(0.24), top.add(0.24), top.add(0.34), fw)
    .mul(amount)
    .mul(near)
    .mul(select(lintel('hood'), 1, 0));
  lay(s, trim, hood, { rough: 0.85, tilt: vec2(0, 0.2) });
  const under = (edge, reach, thrown) =>
    cover(dx, half.negate().sub(reach), half.add(reach), fw.x)
      .mul(cover(edge.sub(y), 0, cast.mul(thrown), fw.y))
      .mul(amount)
      .mul(near)
      .mul(not(opening));
  s.colour.mulAssign(not(under(top.add(0.24), 0.24, 0.1).mul(select(lintel('hood'), 0.4, 0))));

  const ledge = inBox(dx, y, half.negate().sub(0.1), half.add(0.1), float(-0.11), float(0), fw)
    .mul(amount)
    .mul(near)
    .mul(select(ribbon, 0, 1))
    .toVar();
  const drip = under(float(-0.11), 0.1, 0.14);
  s.colour.mulAssign(not(drip.mul(0.42)));
  const stain = cover(dx, half.negate().sub(0.06), half.add(0.06), fw.x)
    .mul(smoothstep(-1.5, -0.1, y))
    .mul(step(y, -0.1))
    .mul(smoothstep(0.42, 0.75, at.rain.x))
    .mul(at.wear)
    .mul(amount);
  s.colour.mulAssign(not(stain.mul(0.42)));
  lay(s, trim.mul(at.noise.y.mul(0.2).add(0.88)), ledge, { rough: 0.9, tilt: vec2(0, 0.25) });
  const drift = at.noise.x.mul(0.05).add(0.035);
  const snow = inBox(dx, y, half.negate().sub(0.1), half.add(0.1), float(-0.03), drift, fw)
    .mul(amount)
    .mul(near)
    .mul(uSnow);

  If(opening.mul(amount).add(far.mul(amount)).greaterThan(0.002), () => {
    const deep = select(ribbon, float(0.09), float(0.2)).mul(calm).toVar();
    const px = dx.add(at.ray.x.mul(deep)).toVar();
    const py = y.add(at.ray.y.mul(deep)).toVar();
    const mean = wide.mul(high).div(cell.bay.mul(lot.storey));
    const share = mix(opening, mean, far).mul(amount).toVar();
    const seated = mix(inBox(px, py, half.negate(), half, float(0), top, fw), 1, far).toVar();
    const jamb = s.colour.mul(mix(0.5, 0.95, step(py, 0)));
    lay(s, jamb, share.mul(not(seated)));
    const shadeX = px.add(at.sunSlope.x.mul(deep));
    const shadeY = py.add(at.sunSlope.y.mul(deep));
    const dark = not(inBox(shadeX, shadeY, half.negate(), half, float(0), top, fw))
      .mul(at.sunlit)
      .mul(calm)
      .toVar();
    const glassed = share.mul(seated).toVar();
    lay(s, frameColour, glassed, { rough: 0.6 });
    const border = select(ribbon, float(0.035), float(0.055)).mul(near);
    drawPane(at, s, glassed, {
      x: px,
      y: py,
      wide,
      high: mix(top, high, far),
      room: cell.bay,
      storey: lot.storey,
      sill,
      id,
      lit: works ? max(litShare(cell, id, far), works.awake) : litShare(cell, id, far),
      look: works,
      frame: border,
      bars: works ? vec4(split(wide, 0.52), split(high, 0.46), 0, 0.018) : barsOf(lot, wide, high),
      veil: select(ribbon, 0.5, 1),
    });
    s.colour.mulAssign(not(dark.mul(glassed).mul(0.55)));
    s.light.mulAssign(not(dark.mul(glassed).mul(0.15)));
  });
  lay(s, SNOW, snow, { rough: 0.95, tilt: vec2(0, 0.4) });
  return opening;
}

export function drawLoggia(lot, at, s, cell, { timbered, trim, far, id }) {
  const { x, v, bay } = cell;
  const wide = bay.toVar();
  const storey = lot.storey;
  const fw = at.fw;
  const calm = not(smoothstep(0.1, 0.4, at.px)).toVar();
  const deep = mix(0.25, 1.35, calm).toVar();
  const slab = cover(v, 0, 0.2, fw.y);
  const half = wide.mul(0.5);
  const tx = half.sub(x.mul(at.ray.x.sign())).div(max(abs(at.ray.x), 0.001));
  const ty = select(at.ray.y.greaterThan(0), storey.sub(v), v.sub(0.2)).div(max(abs(at.ray.y), 0.001));
  const t = min(min(tx, ty), deep).toVar();
  const px = x.add(at.ray.x.mul(t)).toVar();
  const py = v.add(at.ray.y.mul(t)).toVar();
  const back = step(deep.sub(0.001), t).toVar();
  const wood = rgb('#93704b');
  const inside = mix(
    s.colour.mul(0.55),
    wood.mul(pulse(px.div(0.16), 0.06, 1, 0.1).mul(0.25).add(0.6)),
    timbered,
  ).toVar();
  inside.mulAssign(mix(1, 0.5, t.div(deep).mul(0.7)).mul(mix(0.75, 1, back)));
  inside.assign(mix(inside, rgb('#5f5a52').mul(0.8), step(py, 0.21)));
  const sun = step(v.add(at.sunSlope.y.mul(t)), storey).mul(at.sunlit);
  inside.mulAssign(sun.mul(0.5).add(0.6));
  lay(s, inside, 1, { rough: 0.9 });
  const doors = wide.mul(0.62);
  const pane = inBox(px, py, doors.mul(-0.5), doors.mul(0.5), float(0.25), float(2.3), fw).mul(back);
  lay(s, trim, pane);
  drawPane(at, s, pane, {
    x: px,
    y: py.sub(0.25),
    wide: doors,
    high: float(2.05),
    room: wide,
    storey,
    sill: float(0.25),
    id,
    lit: litShare(cell, id, far),
    frame: float(0.06),
    bars: vec4(2, 1, 0, 0.03),
  });
  const slats = not(pulse(x.div(0.13), 0.16, 0.84, fw.x.div(0.13)));
  const braid = not(
    pulse(
      x
        .mul(0.42)
        .add(
          v
            .sub(0.62)
            .mul(0.95)
            .mul(not(mod(cell.index, 2).mul(2))),
        )
        .div(0.34),
      0.13,
      0.87,
      max(fw.x, fw.y).div(0.34),
    ),
  );
  const rail = max(
    cover(v, 1.05, 1.14, fw.y),
    max(cover(v, 0.26, 0.32, fw.y), mix(slats, max(slats, braid), timbered).mul(cover(v, 0.3, 1.08, fw.y))),
  );
  const cloth = rnd(id.x.add(9), id.y).toVar();
  const drape = inBox(x, v, half.mul(cloth.sub(1)), half.mul(cloth), float(0.5), float(1.12), fw).mul(
    step(0.86, rnd(id.y, id.x)),
  );
  const fresh = rnd(floor(x.div(0.13)).add(at.seed), cell.level)
    .mul(0.3)
    .add(0.85);
  const railing = mix(rgb('#3a3d3f'), wood.mul(1.25).mul(fresh), timbered);
  lay(s, railing, rail, { rough: 0.7 });
  lay(s, mix(rgb('#b5553c'), rgb('#4f7488'), step(0.5, cloth)).mul(0.8), drape);
  const post = not(cover(x, half.sub(0.08).negate(), half.sub(0.08), fw.x));
  lay(s, mix(s.colour, wood.mul(1.2), timbered), post.mul(timbered), { rough: 0.8 });
  lay(s, mix(rgb('#8f897e'), wood.mul(1.05), timbered), slab, { rough: 0.9 });
  lay(s, SNOW, cover(v, 1.13, 1.18, fw.y).mul(uSnow), { rough: 0.95 });
}
