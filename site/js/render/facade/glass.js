import { abs, float, floor, fract, If, max, min, mix, select, sign, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { rgb } from '../tsl.js';
import { cityUniforms as U } from '../uniforms.js';
import { cover, glow, inBox, not, pickOf, pulse, rnd } from './frame.js';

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

export function drawPane(
  at,
  s,
  amount,
  { x, y, wide, high, room, storey, sill, id, lit, frame, bars, veil = 1, tint },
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

export function shopInside(at, s, amount, { x, y, wide, id, lit, storey }) {
  const a = rnd(id.x, id.y).toVar();
  const b = rnd(id.x.add(37.1), id.y.add(11.9)).toVar();
  const crisp = not(smoothstep(0.05, 0.2, at.px)).toVar();
  const inside = mix(rgb('#5d4a35'), rgb('#6d6a5c'), a).toVar();
  const lamps = float(0).toVar();
  If(crisp.greaterThan(0), () => {
    const hit = hitRoom(x, y, at.ray, wide, storey, float(5));
    const plaster = pickOf(b, PLASTER);
    const shelf = pulse(hit.y.div(0.46), 0, 0.1, 0.05).mul(step(hit.y, 2.4));
    const item = vec2(floor(hit.x.div(0.17)), floor(hit.y.div(0.46)));
    const wares = pulse(hit.x.div(0.17), 0.1, 0.9, 0.08)
      .mul(
        step(
          fract(hit.y.div(0.46)),
          rnd(item.x, item.y.add(a.mul(51)))
            .mul(0.5)
            .add(0.35),
        ),
      )
      .mul(step(hit.y, 2.3))
      .mul(step(0.25, hit.y));
    const back = mix(
      mix(plaster, pickOf(rnd(item.x.add(3), item.y.add(b.mul(37))), GOODS), wares),
      rgb('#4a3422'),
      shelf,
    );
    const room = mix(plaster.mul(0.8), back, hit.back).toVar();
    room.assign(mix(room, rgb('#6b5138'), hit.floor));
    room.assign(mix(room, rgb('#cfc4ae'), hit.ceiling));
    room.mulAssign(hit.z.mul(-0.4).add(1));
    const counter = vec2(x, y).add(at.ray.mul(1.8)).toVar();
    const desk = cover(counter.y, 0, 1.02, 0.03).mul(
      cover(counter.x, wide.mul(-0.42), wide.mul(a.mul(0.5).sub(0.05)), 0.03),
    );
    room.assign(mix(room, mix(rgb('#7a5534'), rgb('#59402b'), step(counter.y, 0.9)), desk));
    const show = vec2(x, y).add(at.ray.mul(0.4)).toVar();
    const crate = floor(show.x.div(0.42));
    const heap = rnd(crate, a.mul(91)).mul(0.28).add(0.72);
    const fruit = rnd(floor(show.x.mul(13)), floor(show.y.mul(13)).add(a.mul(31)));
    const stall = step(show.y, heap)
      .mul(pulse(show.x.div(0.42), 0.05, 0.95, 0.05))
      .mul(step(0.2, rnd(crate, 7.7)));
    const produce = pickOf(rnd(crate, b.mul(57)), GOODS).mul(fruit.mul(0.6).add(0.6));
    room.assign(mix(room, mix(produce, rgb('#8a6640'), step(show.y, heap.sub(0.16))), stall));
    const hang = vec2(x, y).add(at.ray.mul(1.4)).toVar();
    const each = wide.div(max(floor(wide.div(1.7)), 1));
    const swing = vec2(fract(hang.x.div(each)).sub(0.5).mul(each), hang.y.sub(2.45)).toVar();
    const bulb = smoothstep(0.17, 0.12, swing.mul(vec2(1, 1.5)).length());
    const cord = step(abs(swing.x), 0.012).mul(step(0, swing.y));
    room.assign(mix(room, rgb('#2a2622'), cord));
    room.assign(mix(room, vec3(1, 0.9, 0.72), bulb));
    lamps.assign(bulb.mul(crisp));
    inside.assign(mix(inside, room, crisp));
  });
  const mirror = reflection(at, a);
  const seen = inside.mul(not(mirror.share));
  const day = not(glow.dusk).mul(0.22);
  s.colour.assign(mix(s.colour, seen.mul(0.35), amount));
  s.light.addAssign(mirror.colour.mul(mirror.share).mul(0.5).mul(amount));
  s.light.addAssign(
    seen
      .mul(mix(WARM, PALE, 0.55))
      .mul(lamps.mul(4).add(1.7))
      .mul(lit.mul(max(glow.dusk, day)))
      .mul(amount),
  );
  s.rough.assign(mix(s.rough, 0.1, amount));
  s.metal.assign(mix(s.metal, 0, amount));
  s.tilt.assign(mix(s.tilt, vec2(0), amount));
}
