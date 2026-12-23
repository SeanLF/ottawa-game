import {
  abs,
  float,
  floor,
  fract,
  If,
  max,
  min,
  mix,
  select,
  smoothstep,
  step,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { RULES, USES } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uSnow } from '../uniforms.js';
import { cover, glow, inBox, lay, not, pickOf, pulse, rnd } from './frame.js';
import { drawPane, houseNumber, shopInside } from './glass.js';
import { GOODS, lookIn } from './looks.js';
import { posters, scribble } from './paint.js';

const LAMP = vec3(1, 0.62, 0.3);

function doorLeaf(lot, at, s, { x, y, wide, high, colour, amount, glazed, id, lit }) {
  const fw = at.fw;
  const half = wide.mul(0.5);
  const leaf = inBox(x, y, half.negate(), half, float(0), high, fw).mul(amount).toVar();
  const reveal = 0.16;
  const px = x.add(at.ray.x.mul(reveal)).toVar();
  const py = y.add(at.ray.y.mul(reveal)).toVar();
  const inside = inBox(px, py, half.negate(), half, float(0), high, fw);
  lay(s, s.colour.mul(0.42), leaf);
  const set = leaf.mul(inside).toVar();
  const tall = high.sub(0.38).toVar();
  const frame = not(inBox(px, py, half.negate().add(0.06), half.sub(0.06), float(0), tall, fw));
  const stile = inBox(px, py, half.negate().add(0.16), half.sub(0.16), float(0.16), tall.sub(0.14), fw);
  const split = pulse(px.div(wide).mul(2), 0.08, 0.92, fw.x.div(wide).mul(2));
  const lower = stile.mul(split).mul(cover(py, 0.16, 0.92, fw.y));
  const upper = stile.mul(cover(py, 1.06, tall.sub(0.12), fw.y));
  const worn = at.noise.z
    .mul(0.35)
    .add(0.75)
    .mul(mix(0.72, 1, smoothstep(0, 0.35, py)));
  lay(s, colour.mul(worn), set, { rough: 0.5 });
  s.colour.mulAssign(not(set.mul(lower).mul(0.24)));
  lay(s, colour.mul(0.72), set.mul(frame));
  const light = max(
    inBox(px, py, half.negate().add(0.08), half.sub(0.08), tall.add(0.07), high.sub(0.06), fw),
    upper.mul(glazed),
  );
  drawPane(at, s, set.mul(light), {
    x: px,
    y: py,
    wide,
    high,
    room: float(2.4),
    storey: lot.storey,
    sill: float(0.1),
    id,
    lit,
    frame: float(0.02),
    bars: vec4(2, 1, 0, 0.016),
    veil: float(0),
  });
  const handle = inBox(px, py, half.sub(0.17), half.sub(0.135), float(0.95), float(1.12), fw);
  const slot = inBox(px, py, float(-0.13), float(0.13), float(0.98), float(1.03), fw);
  lay(s, rgb('#b09a63'), set.mul(max(handle, slot)), { rough: 0.35, metal: 0.7 });
}

export function homeDoor(lot, at, s, cell, { trim, colour }) {
  const x = cell.x;
  const wide = lot.num('doorWidth', 0.01);
  const high = lot.num('doorHeight', 0.01);
  const plinth = lot.num('plinth', 0.01).toVar();
  const y = at.y.sub(plinth).toVar();
  const half = wide.mul(0.5);
  const fw = at.fw;
  const id = vec2(at.seed.add(cell.index.mul(7.3)), 2.6);
  const hood = rnd(id.x, 31);
  const surround = inBox(x, y, half.negate().sub(0.16), half.add(0.16), float(-0.05), high.add(0.16), fw);
  lay(s, trim, surround, { rough: 0.75 });
  const canopy = inBox(x, y, half.negate().sub(0.32), half.add(0.32), high.add(0.18), high.add(0.32), fw).mul(
    step(0.45, hood),
  );
  lay(s, mix(trim, rgb('#4b4f52'), step(0.7, hood)), canopy, { rough: 0.6, tilt: vec2(0, 0.3) });
  const thrown = inBox(x, y, half.negate().sub(0.32), half.add(0.32), high.sub(0.25), high.add(0.18), fw).mul(
    step(0.45, hood),
  );
  doorLeaf(lot, at, s, {
    x,
    y,
    wide,
    high,
    colour,
    amount: float(1),
    glazed: step(0.4, rnd(id.x, 47)),
    id,
    lit: step(rnd(id.y, id.x), mix(0.65, 0.25, glow.late)),
  });
  s.colour.mulAssign(not(thrown.mul(0.45)));
  const steps = inBox(x, at.y, half.negate().sub(0.28), half.add(0.28), float(-0.2), plinth, fw);
  const riser = pulse(at.y.div(0.17), 0.12, 1, fw.y.div(0.17));
  lay(s, rgb('#8f897c').mul(at.noise.y.mul(0.4).add(0.7)).mul(riser.mul(0.45).add(0.55)), steps, {
    rough: 0.92,
    tilt: vec2(0, 0.2),
  });
  const lampX = x.sub(half.add(0.34));
  const lampY = y.sub(high.sub(0.25));
  const lamp = inBox(lampX, lampY, float(-0.07), float(0.07), float(-0.13), float(0.13), fw);
  lay(s, rgb('#2a2c2e'), inBox(lampX, lampY, float(-0.09), float(0.09), float(-0.16), float(0.18), fw));
  s.light.addAssign(LAMP.mul(lamp).mul(glow.dusk).mul(2.4));
  const plateY = y.sub(high.sub(0.72)).toVar();
  const plate = inBox(lampX, plateY, float(-0.17), float(0.17), float(0), float(0.17), fw).toVar();
  const figures = houseNumber(at, lampX.div(0.3), plateY.div(0.17), id);
  lay(s, mix(rgb('#e6dcc4'), rgb('#23262a'), figures), plate, { rough: 0.5 });
  s.light.addAssign(s.colour.mul(LAMP).mul(plate).mul(glow.dusk).mul(0.5));
  const pool = float(1).div(vec2(lampX, lampY).length().mul(1.5).add(0.45).pow(3));
  s.light.addAssign(
    s.colour.mul(LAMP).mul(pool.min(3)).mul(glow.dusk).mul(0.34).mul(step(lampY, 0.25).mul(0.6).add(0.4)),
  );
}

export function shopfront(lot, at, s, cell, { trim, doorColour }) {
  const fw = at.fw;
  const use = (name) => select(lot.is('use', USES, name), 1, 0);
  const { shop, rank, x, wide, doorX, hasDoor } = cell.unit;
  const look = lookIn(lot, rank);
  const { trading } = look;
  const room = select(lot.is('use', USES, 'school'), uint(GOODS.indexOf('books')), uint(GOODS.indexOf('waiting')));
  const goods = select(trading.greaterThan(0.5), look.goods, room);
  const id = vec2(at.house.add(shop.mul(7.3)), 2.2).toVar();
  const a = rnd(id.x, 13.3).toVar();
  const b = rnd(id.x, 29.7).toVar();
  const head = lot.num('shopHead', 0.01).toVar();
  const band = lot.num('shopBand', 0.01).toVar();
  const riser = mix(lot.num('riser', 0.01), 0.25, use('lobby')).toVar();
  const half = wide.mul(0.5).toVar();
  const own = mix(look.paint, doorColour, look.first);
  const quiet = mix(trim.mul(0.55), rgb('#33383a'), 0.55);
  const paint = mix(quiet, own, trading).mul(at.noise.z.mul(0.3).add(0.78)).toVar();
  const y = at.y;

  const front = inBox(x, y, half.negate().add(0.06), half.sub(0.06), float(0), band, fw).toVar();
  lay(s, paint, front, { rough: 0.55 });
  const pillar = not(cover(x, half.negate().add(0.24), half.sub(0.24), fw.x)).mul(front);
  const flute = pulse(x.div(0.045), 0.2, 1, fw.x.div(0.045));
  s.colour.mulAssign(not(pillar.mul(not(flute)).mul(0.35)));
  const panel = pulse(x.div(0.8), 0.08, 0.92, fw.x.div(0.8)).mul(cover(y, 0.12, riser.sub(0.08), fw.y));
  s.colour.mulAssign(not(front.mul(panel).mul(0.22)));
  const grime = smoothstep(0.5, 0, y.sub(at.noise.x.mul(0.35))).mul(front);
  lay(s, rgb('#5d564c'), grime.mul(0.5), { rough: 0.95 });

  const board = inBox(x, y, half.negate().add(0.16), half.sub(0.16), head.add(0.12), band.sub(0.08), fw)
    .mul(trading)
    .toVar();
  const aged = at.noise.y.mul(0.24).add(0.84).toVar();
  const boardColour = mix(paint.mul(0.86), look.board.mul(aged), look.boarded);
  lay(s, boardColour, board, { rough: 0.6 });
  const rule = inBox(x, y, half.negate().add(0.24), half.sub(0.24), head.add(0.17), band.sub(0.13), fw);
  lay(s, look.ink.mul(aged), board.mul(look.boarded).mul(not(rule)).mul(0.7), { rough: 0.5 });
  const lip = inBox(x, y, half.negate(), half, band.sub(0.04), band.add(0.1), fw);
  s.colour.mulAssign(not(inBox(x, y, half.negate(), half, band.sub(0.22), band.sub(0.04), fw).mul(0.42)));
  lay(s, paint.mul(0.8), lip, { rough: 0.6, tilt: vec2(0, 0.35) });

  const recess = float(0.13);
  const px = x.add(at.ray.x.mul(recess)).toVar();
  const py = y.add(at.ray.y.mul(recess)).toVar();
  const doorWide = lot.num('doorWidth', 0.01);
  const atDoor = cover(doorX, doorWide.mul(-0.5).sub(0.1), doorWide.mul(0.5).add(0.1), fw.x).mul(hasDoor).toVar();
  const hole = inBox(x, y, half.negate().add(0.28), half.sub(0.28), riser, head, fw).mul(not(atDoor)).toVar();
  const seen = inBox(px, py, half.negate().add(0.28), half.sub(0.28), riser, head, fw);
  lay(s, paint.mul(0.5), hole.mul(not(seen)));
  const pitch = wide.div(max(floor(wide.div(mix(1.1, 1.9, b))), 1));
  const posts = pulse(px.div(pitch), 0.022, 0.978, fw.x.div(pitch));
  const transom = not(cover(py, head.sub(0.52), head.sub(0.46), fw.y));
  const lights = mix(1, pulse(px.div(0.36), 0.06, 0.94, fw.x.div(0.36)), step(head.sub(0.5), py));
  const pane = hole.mul(seen).mul(posts).mul(transom).mul(lights).toVar();
  const always = max(look.awake, max(use('lobby').mul(0.6), use('station')));
  const kept = fract(b.mul(6.1)).mul(0.12).add(0.08);
  const lit = max(max(always, kept), not(glow.late).mul(step(0.12, b)).mul(0.9)).toVar();
  const shut = trading
    .mul(not(look.awake))
    .mul(step(0.55, fract(b.mul(9.7))))
    .mul(glow.late)
    .toVar();
  If(pane.greaterThan(0.002), () => {
    shopInside(at, s, pane, { x: px, y: py, wide, id, lit, storey: lot.ground, riser, goods });
  });
  const slat = pulse(y.div(0.085), 0.14, 1, fw.y.div(0.085));
  lay(s, mix(rgb('#6f7476'), paint.mul(0.8), 0.35).mul(slat.mul(0.4).add(0.6)), hole.mul(shut), {
    rough: 0.6,
    metal: 0.2,
  });
  s.light.mulAssign(not(hole.mul(shut)));
  scribble(at, s, at.noise, float(0.6), float(2.3), hole.mul(shut));

  doorLeaf(lot, at, s, {
    x: doorX,
    y: y.sub(0.1),
    wide: doorWide,
    high: head.sub(0.12),
    colour: paint,
    amount: hasDoor.mul(front),
    glazed: float(1),
    id,
    lit,
  });

  const wash = smoothstep(0.1, 0.9, y.div(band)).mul(0.24).add(0.1);
  s.light.addAssign(s.colour.mul(LAMP).mul(front).mul(not(hole)).mul(wash).mul(lit).mul(glow.dusk));

  const awned = lot
    .on('awning')
    .mul(trading)
    .mul(step(0.3, fract(a.mul(11.3))))
    .toVar();
  const low = head.sub(0.55);
  const scallop = abs(x.div(0.3).fract().sub(0.5)).mul(0.14);
  const cloth = inBox(x, y, half.negate().add(0.1), half.sub(0.1), low.add(scallop), head.add(0.16), fw)
    .mul(awned)
    .toVar();
  const stripe = step(0.5, x.div(0.62).fract());
  const canvas = pickOf(fract(b.mul(3.9)), ['#8a3a2a', '#3f5d46', '#b07a33', '#2f4a5e', '#a5502f'].map(rgb));
  const striped = mix(
    canvas,
    mix(canvas, rgb('#d3c8b0'), 0.85),
    stripe.mul(step(0.5, a)).mul(not(smoothstep(0.2, 0.5, fw.x))),
  );
  const fall = y.sub(low).div(0.7).clamp(0, 1);
  const below = inBox(x, y, half.negate().add(0.1), half.sub(0.1), low.sub(0.5), low.add(0.05), fw)
    .mul(awned)
    .mul(not(cloth));
  s.colour.mulAssign(not(below.mul(0.45)));
  s.light.mulAssign(not(cloth));
  lay(s, striped.mul(fall.mul(0.3).add(0.62)).mul(at.noise.x.mul(0.25).add(0.85)), cloth, {
    rough: 0.9,
    tilt: vec2(0, 0.55),
  });
  lay(s, vec3(0.86, 0.9, 0.96), cloth.mul(uSnow).mul(smoothstep(0.35, 0.6, fall.add(at.noise.x.mul(0.3)))), {
    rough: 0.95,
  });
}

export function workshop(lot, at, s, cell, { trim, colour, pane }) {
  const fw = at.fw;
  const { doorX: x, wide, hasDoor } = cell.unit;
  const head = lot.num('shopHead', 0.01).toVar();
  const span = wide.sub(0.44).toVar();
  const gate = min(3.2, span.mul(0.6)).mul(hasDoor).toVar();
  const half = gate.mul(0.5);
  const hole = inBox(x, at.y, half.negate(), half, float(0), head, fw).toVar();
  const frame = inBox(x, at.y, half.negate().sub(0.18), half.add(0.18), float(0), head.add(0.26), fw).mul(hasDoor);
  lay(s, trim.mul(0.7), frame.mul(not(hole)), { rough: 0.8 });
  const plank = floor(x.div(0.17));
  const seam = pulse(x.div(0.17), 0.05, 0.95, fw.x.div(0.17));
  const brace = not(
    cover(abs(abs(x).sub(half.mul(0.5)).mul(1.3).sub(at.y.sub(1.2)).mul(0.6)), 0.07, 9, max(fw.x, fw.y)),
  );
  const wood = colour.mul(rnd(plank.add(at.seed), 3).mul(0.35).add(0.68)).mul(seam.mul(0.4).add(0.6));
  lay(s, wood, hole, { rough: 0.8 });
  lay(
    s,
    colour.mul(0.62),
    hole.mul(
      max(brace.mul(cover(at.y, 0.3, 2.1, fw.y)), max(cover(at.y, 0.2, 0.38, fw.y), cover(at.y, 2, 2.18, fw.y))),
    ),
  );
  const middle = cover(abs(x), -1, 0.018, fw.x).mul(hole);
  s.colour.mulAssign(not(middle.mul(0.7)));
  s.colour.mulAssign(not(hole.mul(cover(head.sub(at.y), 0, 0.22, fw.y)).mul(0.5)));
  const clear = not(step(abs(x.sub(cell.x)), half.add(cell.bay.mul(0.36)).add(0.18)).mul(hasDoor));
  pane({
    works: lookIn(lot, float(0)),
    amount: clear,
    dx: cell.x,
    v: at.y,
    wide: cell.bay.mul(0.72),
    high: head.sub(RULES.WORKSHOP_SILL),
    sill: float(RULES.WORKSHOP_SILL),
    id: vec2(at.seed.add(cell.index.mul(3.1)), 4.4),
  });
}

export function station(lot, at, s, cell) {
  const fw = at.fw;
  const { x, bay: wide } = cell;
  const head = lot.num('shopHead', 0.01);
  const half = wide.sub(0.44).mul(0.5);
  const hole = inBox(x, at.y, half.negate(), half, float(0), head, fw).toVar();
  const deep = at.ray.mul(3);
  const treads = pulse(at.y.add(deep.y).div(0.17), 0.2, 1, 0.1);
  const lamps = pulse(x.add(deep.x).div(1.4), 0.3, 0.7, 0.1).mul(
    cover(at.y.add(deep.y.mul(0.5)), head.sub(0.35), head.sub(0.22), 0.05),
  );
  const inside = mix(rgb('#5c564b'), rgb('#83796a'), treads.mul(step(at.y.add(deep.y), 1.6)));
  lay(s, inside.mul(0.5), hole);
  s.light.addAssign(
    inside
      .mul(vec3(1, 0.72, 0.42))
      .mul(hole)
      .mul(glow.dusk.mul(0.9).add(0.1))
      .add(vec3(1, 0.8, 0.55).mul(lamps).mul(hole)),
  );
  const sign = inBox(x, at.y, half.negate(), half, head.add(0.12), lot.num('shopBand', 0.01), fw);
  lay(s, rgb('#24425c'), sign, { rough: 0.4 });
  lay(s, rgb('#d8d4c6'), sign.mul(cover(at.y, head.add(0.12), head.add(0.2), fw.y)), { rough: 0.4 });
}

export function blankFront(at, s) {
  posters(at, s);
  const fw = at.fw;
  const x = at.u.div(3.4).fract().mul(3.4);
  const vent = inBox(x, at.y, float(1.9), float(2.7), float(2.3), float(2.8), fw);
  const louvre = pulse(at.y.div(0.07), 0.3, 1, fw.y.div(0.07));
  lay(s, rgb('#6d6f6e').mul(louvre.mul(0.6).add(0.4)), vent, { rough: 0.6, metal: 0.3 });
  scribble(at, s, at.noise, float(0.4), float(2.4), float(1));
}
