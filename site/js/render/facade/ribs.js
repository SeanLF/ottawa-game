import { abs, float, floor, If, max, mix, mod, select, smoothstep, step, vec2 } from 'three/tsl';
import { RIBS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uSnow } from '../uniforms.js';
import { cover, inBox, lay, not, pulse, rnd } from './frame.js';

const IRON = rgb('#3d4144');
const TIN = rgb('#8e9390');

function groupOf(lot, cell) {
  const count = max(floor(cell.bays.div(lot.num('ribBays').max(1))), 1);
  const span = cell.bays.mul(cell.bay).div(count).toVar();
  const whole = floor(cell.inner.div(span)).clamp(0, count.sub(1)).toVar();
  return { x: cell.inner.sub(whole.add(0.5).mul(span)).toVar(), wide: span, index: whole };
}

const grained = (at, colour) => colour.mul(at.noise.x.mul(0.3).add(at.rain.y.mul(0.2)).add(0.78));

function rib(at, s, colour, distance, half, amount) {
  const width = max(at.fw.x, at.fw.y.mul(0.5));
  const shadow = cover(
    distance.sub(half).sub(0.02),
    -0.2,
    mix(float(0.06), abs(at.sunSlope.x).min(1.5).mul(0.14), at.sunlit),
    width,
  );
  s.colour.mulAssign(not(shadow.mul(amount).mul(0.34)));
  const body = cover(distance, half.negate(), half, width).mul(amount).toVar();
  lay(s, grained(at, colour), body, { rough: 0.72 });
  s.colour.mulAssign(not(body.mul(cover(abs(distance), half.sub(0.02), half, width)).mul(0.25)));
  return body;
}

export function ribPanels(lot, at, s, cell, timber) {
  If(lot.is('ribs', RIBS, 'bays').and(cell.level.greaterThan(0.5)), () => {
    const g = groupOf(lot, cell);
    const half = g.wide.mul(0.5).sub(0.42).toVar();
    const bow = not(g.x.div(half).pow(2)).max(0).mul(0.13).toVar();
    const inside = cover(g.x, half.negate(), half, at.fw.x)
      .mul(step(bow.negate().add(0.13), at.y.sub(lot.ground)))
      .toVar();
    const lap = cell.v.add(bow);
    const boards = pulse(lap.div(0.17), 0.07, 1, at.fw.y.div(0.17));
    const each = rnd(floor(lap.div(0.17)).add(cell.level.mul(31)), g.index.add(at.seed));
    const skin = grained(at, timber.mul(0.92)).mul(boards.mul(0.35).add(0.65)).mul(each.mul(0.22).add(0.88));
    lay(s, skin, inside, { rough: 0.75, tilt: vec2(g.x.div(half).mul(0.75), 0) });
    const lip = cover(lap, 0.02, 0.2, at.fw.y).mul(inside);
    lay(s, grained(at, timber.mul(1.12)), lip, { rough: 0.7, tilt: vec2(g.x.div(half).mul(0.75), 0.15) });
    s.colour.mulAssign(not(cover(lap, lot.storey.sub(0.16), lot.storey.add(0.02), at.fw.y).mul(inside).mul(0.38)));
  });
}

export function ribs(lot, at, s, cell, timber) {
  const is = (name) => lot.is('ribs', RIBS, name);
  const width = max(at.fw.x, at.fw.y);
  If(is('porch').and(cell.level.lessThan(0.5)), () => {
    const g = groupOf(lot, cell);
    const flank = step(0.5, at.side);
    const x = mix(cell.unit.x, g.x, flank).toVar();
    const wide = mix(cell.unit.wide, g.wide, flank).toVar();
    const cx = x.sub(wide.mul(0.04)).toVar();
    const rx = wide.mul(0.5).sub(0.22).toVar();
    const spring = float(1.7);
    const rise = float(1.15);
    const above = step(spring, at.y);
    const q = vec2(cx.div(rx), at.y.sub(spring).div(mix(4.6, rise, above)));
    const r = q.length().toVar();
    const leg = max(above, step(cx, 0)).toVar();
    const under = cover(r, -1, 0.94, width).mul(leg);
    s.colour.mulAssign(not(under.mul(smoothstep(0.9, 3, at.y)).mul(0.42)));
    const tin = cover(r, 1.05, 1.2, width.div(rise)).mul(above).toVar();
    const plate = pulse(q.x.mul(5).add(0.5), 0.03, 0.97, at.fw.x.mul(5).div(rx));
    const mended = step(0.86, rnd(floor(q.x.mul(5).add(0.5)), at.seed));
    lay(s, mix(TIN, rgb('#7c5a46'), mended).mul(plate.mul(0.3).add(0.7)), tin, {
      rough: 0.5,
      metal: 0.2,
      tilt: vec2(q.x, 0.8),
    });
    lay(s, rgb('#dbe2ea'), cover(r, 1.14, 1.26, width.div(rise)).mul(above).mul(uSnow), { rough: 0.95 });
    rib(at, s, timber, r.sub(1).mul(mix(rx, rise, above)), float(0.1), leg.mul(step(-0.1, at.y)));
    const foot = inBox(cx, at.y, rx.negate().sub(0.24), rx.negate().add(0.24), float(-0.2), float(0.42), at.fw);
    lay(s, rgb('#8c877b').mul(at.noise.y.mul(0.4).add(0.8)), foot, { rough: 0.95 });
  })
    .ElseIf(is('bays').and(cell.level.greaterThan(0.5)), () => {
      const g = groupOf(lot, cell);
      const phase = cell.v.div(lot.storey).mul(Math.PI * 2);
      const line = g.wide.mul(0.5).sub(0.34).add(phase.sin().mul(0.075));
      const body = rib(at, s, timber.mul(1.18), abs(g.x).sub(line), float(0.085), float(1));
      const bolt = vec2(abs(g.x).sub(line), abs(cell.v.sub(lot.storey.mul(0.5))).sub(lot.storey.mul(0.44))).length();
      lay(s, IRON, body.mul(cover(bolt, -1, 0.04, width)), { rough: 0.5, metal: 0.5 });
      const plate = inBox(abs(g.x).sub(line), cell.v, float(0.085), float(0.3), float(-0.02), float(0.09), at.fw);
      lay(s, IRON, plate, { rough: 0.5, metal: 0.5 });
    })
    .ElseIf(is('tower').and(cell.level.greaterThan(0.5)), () => {
      const g = groupOf(lot, cell);
      const climb = at.y.sub(lot.ground).div(lot.eaves.sub(lot.ground)).clamp(0, 1);
      const edge = g.wide.mul(0.5).sub(abs(g.x));
      const lean = mix(0.95, 0.16, climb);
      const stack = lot.storey.mul(3);
      const piece = floor(at.y.sub(lot.ground).div(stack));
      const fresh = rnd(piece.add(g.index.mul(7)), at.seed.add(g.x.sign()))
        .mul(0.35)
        .add(0.8);
      const body = rib(at, s, timber.mul(fresh).mul(1.15), edge.sub(lean), float(0.14), float(1));
      const joint = cover(mod(at.y.sub(lot.ground), stack), 0, 0.3, at.fw.y);
      lay(s, IRON, body.mul(joint), { rough: 0.5, metal: 0.5 });
      lay(s, rgb('#7d7a73'), cover(cell.v, 0, 0.18, at.fw.y).mul(not(body)).mul(0.8), { rough: 0.85 });
    })
    .ElseIf(is('hall'), () => {
      const g = groupOf(lot, cell);
      const crown = lot.ground.sub(0.25).toVar();
      const radius = g.wide.mul(0.5).sub(0.14).toVar();
      const drop = float(1.9);
      const q = vec2(g.x.div(radius), at.y.sub(crown.sub(drop)).div(drop)).toVar();
      const above = step(0, q.y);
      const arch = q
        .length()
        .sub(1)
        .mul(select(above.greaterThan(0.5), drop, radius));
      const post = radius.sub(abs(g.x));
      rib(at, s, timber, arch, float(0.13), above);
      rib(at, s, timber.mul(1.1), post, float(0.15), step(at.y, lot.ground.add(0.1)));
      const base = cover(at.y, -0.3, 0.75, at.fw.y).mul(cover(post, -0.3, 0.3, at.fw.x));
      lay(s, rgb('#8a8577').mul(at.noise.y.mul(0.4).add(0.8)), base, { rough: 0.95 });
      lay(s, IRON, cover(at.y, 0.75, 0.95, at.fw.y).mul(cover(post, -0.17, 0.17, at.fw.x)), { rough: 0.5, metal: 0.5 });
      const beam = cover(at.y, lot.ground.sub(0.2), lot.ground.add(0.1), at.fw.y);
      lay(s, grained(at, timber), beam, { rough: 0.8 });
    });
}
