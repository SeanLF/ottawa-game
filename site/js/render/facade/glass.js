import {
  abs,
  float,
  floor,
  fract,
  If,
  max,
  min,
  mix,
  mod,
  select,
  sign,
  smoothstep,
  step,
  texture,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { rgb } from '../tsl.js';
import { cityUniforms as U } from '../uniforms.js';
import { cover, glow, inBox, not, pickOf, pulse, rnd } from './frame.js';
import { COLUMNS, makeGoods, ROWS } from './goods.js';
import { GOODS as GOODS_NAMES } from './looks.js';

const WARM = vec3(1, 0.6, 0.27);
const PALE = vec3(1, 0.76, 0.48);
const PLASTER = ['#a89878', '#8e9a8a', '#b08a68', '#8a94a0', '#b5ab98', '#9a6e5a'].map(rgb);
const CLOTH = ['#c9bda2', '#8f7d63', '#66757c', '#71785a', '#8f5c46', '#b9b4a8'].map(rgb);
const GOODS = ['#a3432f', '#3a6478', '#c89a42', '#4d7440', '#d6cbb2', '#8a5a33'].map(rgb);

function hitRoom(x, y, ray, wide, high, deep) {
  const half = wide.mul(0.5);
  const tx = half.sub(x.mul(sign(ray.x))).div(max(abs(ray.x), 0.001));
  const ty = select(ray.y.greaterThan(0), high.sub(y), y).div(max(abs(ray.y), 0.001));
  const t = min(min(tx, ty), deep).toVar();
  const side = step(tx, min(ty, deep));
  const level = step(ty, min(tx, deep)).mul(not(side));
  return {
    x: x.add(ray.x.mul(t)).toVar(),
    y: y.add(ray.y.mul(t)).toVar(),
    z: t.div(deep).toVar(),
    ceiling: level.mul(step(0, ray.y)).toVar(),
    floor: level.mul(step(ray.y, 0)).toVar(),
    back: not(side).mul(not(level)).toVar(),
  };
}

function dwelling(at, x, y, wide, high, a, b, crisp) {
  const hit = hitRoom(x, y, at.ray, wide, high, high.mul(1.25));
  const plaster = pickOf(a, PLASTER);
  const picture = inBox(hit.x, hit.y, a.sub(0.7), a.sub(0.1), 1.3, 1.95, vec2(0.02));
  const shelf = step(0.5, b)
    .mul(pulse(hit.y.div(0.38), 0, 0.12, 0.05))
    .mul(cover(hit.x, b.sub(0.9), b.add(0.2), 0.02));
  const books = step(0.5, b)
    .mul(cover(hit.x, b.sub(0.86), b.add(0.16), 0.02))
    .mul(pulse(hit.y.div(0.38), 0.12, 0.74, 0.05))
    .mul(cover(hit.y, 0.3, 2.1, 0.02));
  const spine = pickOf(rnd(floor(hit.x.div(0.07)), floor(hit.y.div(0.38)).add(a.mul(91))), GOODS);
  const back = mix(mix(plaster, spine.mul(0.7), books), rgb('#4a3422'), max(shelf, picture.mul(0.8)));
  const boards = rgb('#6b4b30').mul(pulse(hit.x.div(0.2), 0.05, 1, 0.1).mul(0.3).add(0.7));
  const lamp = smoothstep(0.34, 0.16, vec2(hit.x, hit.z.sub(0.42).mul(3)).length()).mul(hit.ceiling);
  const shell = mix(plaster.mul(0.86), back, hit.back.mul(crisp)).toVar();
  shell.assign(mix(shell, boards, hit.floor));
  shell.assign(mix(shell, rgb('#d8cfbc'), hit.ceiling));
  const corner = smoothstep(0, 0.45, wide.mul(0.5).sub(abs(hit.x)))
    .mul(0.3)
    .add(0.7);
  shell.mulAssign(hit.z.mul(-0.45).add(1).mul(corner));
  return { colour: shell, lamp: lamp.mul(crisp) };
}

function reflection(at, tiltA) {
  const rise = at.climb.add(tiltA.sub(0.5).mul(0.09)).toVar();
  const roofs = rnd(floor(at.u.mul(0.22).add(at.ray.x.mul(1.4))), at.seed)
    .mul(0.24)
    .add(0.2);
  const sky = mix(U.uSkyHorizonColor, U.uSkyTopColor, smoothstep(0.25, 0.95, rise));
  const across = mix(rgb('#6b5d50'), rgb('#8d7d69'), smoothstep(-0.2, 0.3, rise))
    .mul(U.uSkyHorizonColor)
    .mul(0.5);
  const bounce = at.facing.oneMinus();
  const share = bounce.mul(bounce).mul(bounce).mul(0.72).add(0.16);
  return { colour: mix(across, sky, smoothstep(roofs.sub(0.05), roofs.add(0.05), rise)), share };
}

const CELL = 1.75;
let atlas = null;
function goodsAt(goods, x, y, px, id) {
  atlas ??= makeGoods(GOODS_NAMES);
  const along = x.div(CELL).toVar();
  const cell = floor(along);
  const flip = step(0.5, rnd(cell, id.x.add(5.3)));
  const u = mix(fract(along), not(fract(along)), flip).clamp(0.008, 0.992);
  const v = y.div(CELL).toVar();
  const kind = float(goods);
  const column = mod(kind, COLUMNS);
  const row = floor(kind.div(COLUMNS));
  const spot = vec2(column.add(u).div(COLUMNS), not(row.add(not(v.clamp(0.008, 0.992))).div(ROWS)));
  const level = px.div(CELL).mul(256).max(1).log2().min(5);
  const seen = texture(atlas, spot).level(level);
  return vec4(seen.xyz.div(seen.w.max(0.05)), seen.w.mul(step(0, v)).mul(step(v, 1)));
}

export function houseNumber(at, x, y, id) {
  atlas ??= makeGoods(GOODS_NAMES);
  const along = x.add(0.5).clamp(0.001, 0.999).mul(3).toVar();
  const place = floor(along);
  const digit = floor(rnd(id.x.add(place.mul(7.7)), id.y.add(19.3)).mul(mix(9, 10, step(0.5, place)))).add(
    not(step(0.5, place)),
  );
  const cell = GOODS_NAMES.indexOf('digits');
  const u = mod(digit, 5).add(fract(along)).div(5);
  const v = floor(digit.div(5))
    .add(not(y.clamp(0.02, 0.98)))
    .div(2);
  const spot = vec2(u.add(cell % COLUMNS).div(COLUMNS), not(v.add(Math.floor(cell / COLUMNS)).div(ROWS)));
  return texture(atlas, spot).level(at.px.div(0.11).mul(51).max(1).log2().min(4)).w;
}

export function drawPane(
  at,
  s,
  amount,
  { x, y, wide, high, room, storey, sill, id, lit, frame, bars, veil = 1, tint, look },
) {
  const a = rnd(id.x, id.y).toVar();
  const b = rnd(id.x.add(37.1), id.y.add(11.9)).toVar();
  const c = rnd(id.x.add(5.7), id.y.add(83.3)).toVar();
  const crisp = not(smoothstep(0.035, 0.12, at.px)).toVar();
  const inside = vec3(0.18, 0.165, 0.145).toVar();
  const lamp = float(0).toVar();
  If(crisp.greaterThan(0), () => {
    const view = dwelling(at, x.add(b.sub(0.5).mul(0.7)), y.add(sill), room, storey, a, b, crisp);
    inside.assign(mix(inside, view.colour, crisp));
    lamp.assign(view.lamp);
    if (look) {
      const show = vec2(x, y).add(at.ray.mul(0.35));
      const wares = goodsAt(look.goods, show.x.add(a.mul(9)), show.y.add(sill).sub(0.75), at.px, id).toVar();
      inside.assign(mix(inside, wares.xyz, wares.w.mul(crisp).mul(look.trading)));
      return;
    }
    const near = vec2(x, y).add(at.ray.mul(0.1)).toVar();
    const half = wide.mul(0.5);
    const left = smoothstep(0.25, 1, c).mul(0.5).mul(wide).mul(veil);
    const right = smoothstep(0.25, 1, fract(c.mul(7.3)))
      .mul(0.5)
      .mul(wide)
      .mul(veil);
    const blind = step(0.72, b)
      .mul(fract(b.mul(13.7)).mul(0.75))
      .mul(high)
      .mul(veil);
    const drape = max(
      max(
        step(near.x, half.negate().add(left)).mul(step(0.05, left)),
        step(half.sub(right), near.x).mul(step(0.05, right)),
      ),
      step(high.sub(blind), near.y).mul(step(0.05, blind)),
    ).mul(crisp);
    const fold = near.x.mul(46).add(a.mul(9)).sin().mul(0.16).add(0.84);
    const cloth = pickOf(fract(a.mul(5.3)), CLOTH).mul(fold);
    inside.assign(mix(inside, cloth, drape));
    lamp.mulAssign(not(drape));
    const pot = fract(c.mul(17.3)).sub(0.5).mul(wide).mul(0.55);
    const leafy = vec2(near.x.sub(pot), near.y.sub(0.24)).toVar();
    const wild = rnd(floor(leafy.x.mul(26)), floor(leafy.y.mul(26)).add(a.mul(77)));
    const plant = step(0.42, fract(a.mul(3.7))).mul(step(leafy.length(), wild.mul(0.13).add(0.1)));
    const clay = step(0.42, fract(a.mul(3.7)))
      .mul(step(abs(leafy.x), 0.09))
      .mul(step(near.y, 0.17));
    inside.assign(mix(inside, mix(rgb('#33502a'), rgb('#6c8a46'), wild), plant.mul(crisp)));
    inside.assign(mix(inside, rgb('#a05a38'), clay.mul(crisp)));
  });
  const fw = at.fw;
  const half = wide.mul(0.5);
  const inner = inBox(x, y, half.negate().add(frame), half.sub(frame), frame, high.sub(frame), fw);
  const columns = pulse(
    x.div(wide).add(0.5).mul(bars.x),
    bars.w.div(wide.div(bars.x)),
    not(bars.w.div(wide.div(bars.x))),
    fw.x.mul(bars.x).div(wide),
  );
  const rows = pulse(
    y.div(high).mul(bars.y),
    bars.w.div(high.div(bars.y)),
    not(bars.w.div(high.div(bars.y))),
    fw.y.mul(bars.y).div(high),
  );
  const rail = not(cover(y, high.mul(bars.z).sub(0.028), high.mul(bars.z).add(0.028), fw.y).mul(step(0.01, bars.z)));
  const clear = inner.mul(columns).mul(rows).mul(rail).mul(amount).toVar();

  const mirror = reflection(at, a);
  const hue = mix(WARM, PALE, fract(b.mul(9.1)));
  const shining = lit.mul(glow.dusk);
  const seen = inside.mul(not(mirror.share));
  s.colour.assign(mix(s.colour, seen.mul(0.3).mul(tint ?? vec3(1)), clear));
  s.light.addAssign(mirror.colour.mul(mirror.share).mul(0.5).mul(clear));
  s.light.addAssign(seen.mul(hue).mul(lamp.mul(5).add(1.5)).mul(shining).mul(clear));
  s.rough.assign(mix(s.rough, 0.12, clear));
  s.tilt.assign(mix(s.tilt, vec2(a, b).sub(0.5).mul(0.035), clear));
  s.metal.assign(mix(s.metal, 0, clear));
  return clear;
}

export function shopInside(at, s, amount, { x, y, wide, id, lit, storey, riser, goods }) {
  const a = rnd(id.x, id.y).toVar();
  const b = rnd(id.x.add(37.1), id.y.add(11.9)).toVar();
  const crisp = not(smoothstep(0.05, 0.2, at.px)).toVar();
  const papered = select(goods.equal(uint(GOODS_NAMES.indexOf('papered'))), 1, 0).toVar();
  const inside = mix(mix(rgb('#5d4a35'), rgb('#6d6a5c'), a), rgb('#9a917c'), papered).toVar();
  const lamps = float(0).toVar();
  If(crisp.greaterThan(0), () => {
    const hit = hitRoom(x, y, at.ray, wide, storey, float(4.2));
    const plaster = pickOf(b, PLASTER);
    const wares = goodsAt(goods, hit.x.add(a.mul(9)), hit.y.sub(0.12).div(1.25), at.px.mul(2), id.add(3)).toVar();
    const back = mix(plaster, wares.xyz.mul(0.72), wares.w.mul(step(0.2, float(goods))));
    const room = mix(plaster.mul(0.8), back, hit.back).toVar();
    room.assign(mix(room, rgb('#6b5138'), hit.floor));
    room.assign(mix(room, rgb('#cfc4ae'), hit.ceiling));
    room.mulAssign(hit.z.mul(-0.4).add(1));
    const hang = vec2(x, y).add(at.ray.mul(1.4)).toVar();
    const each = wide.div(max(floor(wide.div(1.7)), 1));
    const swing = vec2(fract(hang.x.div(each)).sub(0.5).mul(each), hang.y.sub(2.45)).toVar();
    const bulb = smoothstep(0.17, 0.12, swing.mul(vec2(1, 1.5)).length());
    const cord = step(abs(swing.x), 0.012).mul(step(0, swing.y));
    room.assign(mix(room, rgb('#2a2622'), cord));
    room.assign(mix(room, vec3(1, 0.9, 0.72), bulb));
    const show = vec2(x, y)
      .add(at.ray.mul(mix(0.4, 0.02, papered)))
      .toVar();
    const up = show.y.sub(riser);
    const front = goodsAt(
      goods,
      show.x.add(b.mul(7)),
      mix(up, fract(up.div(CELL)).mul(CELL), papered),
      at.px,
      id,
    ).toVar();
    const shown = front.w.mul(max(papered, step(0.1, rnd(floor(show.x.add(b.mul(7)).div(CELL)), a.mul(53)))));
    room.assign(mix(room, front.xyz, shown.mul(step(0.5, float(goods)))));
    lamps.assign(bulb.mul(not(shown)).mul(crisp));
    inside.assign(mix(inside, room, crisp));
  });
  const mirror = reflection(at, a);
  const seen = inside.mul(not(mirror.share));
  const day = not(glow.dusk).mul(mix(0.42, 0, papered));
  s.colour.assign(mix(s.colour, seen.mul(mix(0.35, 0.8, papered)), amount));
  s.light.addAssign(mirror.colour.mul(mirror.share).mul(0.5).mul(amount));
  s.light.addAssign(
    seen
      .mul(mix(WARM, PALE, 0.55))
      .mul(lamps.mul(4).add(1.7))
      .mul(lit.mul(not(papered)).mul(max(glow.dusk, day)))
      .mul(amount),
  );
  s.rough.assign(mix(s.rough, 0.1, amount));
  s.metal.assign(mix(s.metal, 0, amount));
  s.tilt.assign(mix(s.tilt, vec2(0), amount));
}
