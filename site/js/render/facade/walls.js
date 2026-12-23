import { abs, float, floor, fract, If, max, mix, mod, sin, smoothstep, step, uint, vec2, vec3 } from 'three/tsl';
import { WALLS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { cover, not, pulse, rnd } from './frame.js';

const SOFT_JOINT = 0.012;

function units(at, u, y, long, high, joint, stagger) {
  const row = floor(y.div(high)).toVar();
  const x = u.div(long).add(stagger(row)).toVar();
  const cell = vec2(floor(x), row).toVar();
  const seen = not(smoothstep(0.3, 0.85, max(at.fw.x.div(long), at.fw.y.div(high)))).toVar();
  const jx = float(joint).div(long);
  const jy = float(joint).div(high);
  const face = pulse(x, jx, not(jx), at.fw.x.div(long)).mul(pulse(y.div(high), jy, not(jy), at.fw.y.div(high)));
  const px = fract(x);
  const py = fract(y.div(high));
  const lip = (p, size) => {
    const reach = float(0.022).div(size);
    return smoothstep(not(reach), 1, p).sub(smoothstep(reach, 0, p));
  };
  const crisp = not(smoothstep(0.004, 0.014, at.px));
  return {
    a: rnd(cell.x.add(at.seed), cell.y),
    b: rnd(cell.x.add(at.seed).add(71.7), cell.y.add(13.1)),
    cell,
    seen,
    joint: not(face),
    lip: vec2(lip(px, long), lip(py, high)).mul(crisp).mul(0.55),
  };
}

const spread = (r, seen, amount) => r.sub(0.5).mul(amount).mul(seen).add(1);

function brick(at, s, noise) {
  const style = rnd(at.house, 3.1);
  const header = (row) => step(mod(row, 6), 0.5);
  const k = units(at, at.u, at.y, 0.225, 0.076, 0.0055, (row) => mod(row, 2).mul(0.5).add(header(row).mul(0.25)));
  const dark = step(0.9, k.b).mul(k.seen);
  const face = s.colour
    .mul(spread(k.a, k.seen, 0.42))
    .mul(mix(vec3(1), vec3(1.1, 0.97, 0.86), k.b.sub(0.5).mul(k.seen)))
    .mul(not(dark.mul(0.38)))
    .toVar();
  const mortar = mix(rgb('#a79c8a'), mix(s.colour, rgb('#5f554b'), 0.6), step(0.55, style));
  s.colour.assign(mix(face, mortar.mul(noise.x.mul(0.4).add(0.75)), k.joint.mul(0.82)));
  s.tilt.assign(vec2(k.a, k.b).sub(0.5).mul(0.13).mul(k.seen).add(k.lip));
  s.rough.assign(0.88);
}

function stone(at, s, noise) {
  const wobble = noise.zw
    .sub(0.5)
    .mul(0.05)
    .mul(not(smoothstep(0.02, 0.08, at.px)));
  const tall = mix(0.26, 0.4, rnd(at.house, 8.7));
  const k = units(at, at.u.add(wobble.x), at.y.add(wobble.y), 0.62, tall, 0.012, (row) =>
    rnd(row, at.seed).mul(3).add(mod(row, 2).mul(0.5)),
  );
  const warm = mix(vec3(0.93, 0.98, 1.06), vec3(1.08, 1, 0.88), k.b);
  const face = s.colour
    .mul(spread(k.a, k.seen, 0.5))
    .mul(mix(vec3(1), warm, k.seen))
    .mul(noise.y.sub(0.5).mul(0.35).add(1));
  s.colour.assign(mix(face, s.colour.mul(0.66), k.joint.mul(0.85)));
  s.tilt.assign(vec2(k.a, k.b).sub(0.5).mul(0.2).mul(k.seen).add(k.lip).add(noise.xy.sub(0.5).mul(0.35).mul(k.seen)));
  s.rough.assign(0.93);
}

function lapped(at, s, noise, high, long, natural) {
  const row = floor(at.y.div(high)).toVar();
  const d = fract(at.y.div(high)).toVar();
  const x = at.u.div(long).add(rnd(row, at.seed).mul(5));
  const id = rnd(floor(x).add(at.seed), row).toVar();
  const seen = not(smoothstep(0.35, 0.9, at.fw.y.div(high))).toVar();
  const shadow = smoothstep(0.8, 0.97, d).mul(seen);
  const seam = not(pulse(x, SOFT_JOINT / 4, 1 - SOFT_JOINT / 4, at.fw.x.div(long))).mul(0.5);
  s.colour.mulAssign(spread(id, seen, natural ? 0.34 : 0.14).mul(noise.y.sub(0.5).mul(0.16).add(1)));
  s.colour.mulAssign(not(shadow.mul(0.6)).mul(not(seam)));
  s.tilt.assign(vec2(noise.x.sub(0.5).mul(0.04), float(-0.13).mul(seen)));
  s.rough.assign(natural ? 0.85 : 0.7);
  return { id, seen, d };
}

function clapboard(at, s, noise, wear) {
  lapped(at, s, noise, 0.135, 3.4, false);
  const low = not(smoothstep(0, 9, at.y)).mul(0.12);
  const peel = smoothstep(
    0,
    0.07,
    noise.z
      .mul(0.62)
      .add(noise.w.mul(0.38))
      .sub(float(0.86).sub(wear.mul(0.2)).sub(low)),
  );
  const gone = peel.mul(
    not(smoothstep(0.03, 0.2, at.px))
      .mul(0.75)
      .add(0.25),
  );
  s.colour.assign(mix(s.colour, rgb('#7d7468').mul(noise.x.mul(0.5).add(0.7)), gone));
  s.rough.assign(mix(s.rough, 0.95, gone));
}

function board(at, s, noise) {
  const { id, seen } = lapped(at, s, noise, 0.34, 2.75, true);
  const fresh = step(0.93, id).mul(seen);
  s.colour.assign(mix(s.colour, rgb('#a87c4e').mul(noise.x.mul(0.4).add(0.8)), fresh.mul(0.85)));
  const nail = pulse(at.u.div(0.55), 0.48, 0.52, at.fw.x.div(0.55)).mul(
    pulse(at.y.div(0.34), 0.1, 0.15, at.fw.y.div(0.34)),
  );
  s.colour.mulAssign(not(nail.mul(0.5)));
}

function timber(at, s, noise) {
  const wide = 0.15;
  const x = at.u.div(wide).toVar();
  const id = rnd(floor(x).add(at.seed), floor(at.y.div(3.1))).toVar();
  const seen = not(smoothstep(0.35, 0.9, at.fw.x.div(wide))).toVar();
  const groove = not(pulse(x, 0.04, 0.96, at.fw.x.div(wide)));
  const fibre = at.grain(26, 1.1).x.sub(0.5).mul(0.4).mul(seen);
  const silver = smoothstep(0.35, 0.75, noise.w.mul(0.6).add(rnd(at.house, 5).mul(0.4)));
  s.colour.mulAssign(spread(id, seen, 0.4).mul(fibre.add(1)));
  s.colour.assign(mix(s.colour, vec3(s.colour.dot(vec3(0.33))).mul(vec3(1.05, 1.02, 0.98)), silver.mul(0.55)));
  s.colour.mulAssign(not(groove.mul(0.55)));
  s.tilt.assign(vec2(id.sub(0.5).mul(0.08).mul(seen), 0));
  s.rough.assign(0.86);
}

function tile(at, s, noise) {
  const slim = step(0.5, rnd(at.house, 21));
  const k = units(at, at.u, at.y, mix(0.105, 0.24, slim), mix(0.105, 0.062, slim), 0.004, () => float(0));
  const lost = step(0.992, k.b).mul(k.seen);
  s.colour.mulAssign(spread(k.a, k.seen, 0.2).mul(noise.y.sub(0.5).mul(0.12).add(1)));
  s.colour.assign(mix(s.colour, rgb('#8d877c'), max(k.joint.mul(0.5), lost)));
  s.tilt.assign(vec2(k.a, k.b).sub(0.5).mul(0.05).mul(k.seen).add(k.lip.mul(0.5)));
  s.rough.assign(mix(0.32, 0.85, max(k.joint, lost)));
}

function render(at, s, noise, wear) {
  const soft = at.grain(0.55, 0.42, 3);
  const mottle = soft.x.mul(0.6).add(noise.x.mul(0.4)).sub(0.5);
  s.colour.mulAssign(mottle.mul(wear.mul(0.55).add(0.2)).add(1));
  const crack = not(smoothstep(0.004, 0.016, abs(soft.y.sub(0.5)))).mul(step(0.55, soft.z));
  const near = not(smoothstep(0.01, 0.05, at.px));
  const low = smoothstep(2.6, 0, at.y).mul(0.07);
  const edge = soft.w
    .mul(0.45)
    .add(noise.z.mul(0.55))
    .sub(float(0.85).sub(wear.mul(0.1)).sub(low))
    .toVar();
  const flaked = smoothstep(0, 0.02, edge);
  const row = floor(at.y.div(0.076));
  const bond = pulse(at.u.div(0.225).add(mod(row, 2).mul(0.5)), 0.03, 0.97, at.fw.x.div(0.225)).mul(
    pulse(at.y.div(0.076), 0.09, 0.91, at.fw.y.div(0.076)),
  );
  s.colour.mulAssign(not(smoothstep(-0.05, 0, edge).mul(0.2)));
  s.colour.mulAssign(not(crack.mul(near).mul(wear).mul(0.6)));
  s.colour.assign(
    mix(s.colour, rgb('#7a5a4c').mul(noise.y.mul(0.5).add(0.6)).mul(bond.mul(0.35).add(0.65)), flaked.mul(0.8)),
  );
  s.tilt.assign(noise.xy.sub(0.5).mul(0.1).mul(near));
  s.rough.assign(0.94);
}

function concrete(at, s, noise, storey) {
  const k = units(at, at.u, at.y, 2.6, storey, 0.012, () => rnd(at.house, 4));
  const boards = pulse(at.y.div(0.19), 0.03, 1, at.fw.y.div(0.19));
  const tie = pulse(at.u.div(1.3), 0.485, 0.515, at.fw.x.div(1.3)).mul(
    pulse(at.y.div(1.4), 0.485, 0.515, at.fw.y.div(1.4)),
  );
  s.colour.mulAssign(spread(k.a, k.seen, 0.2).mul(noise.x.add(noise.y).sub(1).mul(0.2).add(1)));
  s.colour.mulAssign(
    boards
      .mul(0.1)
      .add(0.9)
      .mul(not(k.joint.mul(0.45)))
      .mul(not(tie.mul(0.6))),
  );
  s.rough.assign(0.9);
}

function metal(at, s, noise, wear) {
  const seen = not(smoothstep(0.25, 0.8, at.fw.x.div(0.09)));
  const wave = at.u.div(0.09).mul(Math.PI * 2);
  const sheet = rnd(floor(at.u.div(0.9)).add(at.seed), floor(at.y.div(2.4)));
  const seam = not(pulse(at.u.div(0.9), 0.012, 0.988, at.fw.x.div(0.9)));
  const run = at.grain(2.2, 0.16, 9);
  const rust = smoothstep(
    0,
    0.16,
    run.x
      .mul(0.65)
      .add(noise.y.mul(0.35))
      .sub(float(0.84).sub(wear.mul(0.3))),
  ).mul(wear);
  s.colour.mulAssign(sheet.sub(0.5).mul(0.24).add(1).mul(sin(wave).mul(0.1).mul(seen).add(1)));
  s.colour.mulAssign(not(seam.mul(0.4)));
  s.colour.assign(mix(s.colour, mix(rgb('#6e4028'), rgb('#8b5a35'), noise.z), rust.mul(0.85)));
  s.tilt.assign(vec2(sin(wave.add(1.57)).mul(0.5).mul(seen), 0));
  s.rough.assign(mix(0.48, 0.92, rust));
  s.metal.assign(mix(0.35, 0, rust));
}

function glass(s, noise) {
  s.colour.mulAssign(noise.y.mul(0.12).add(0.6));
  s.rough.assign(0.22);
  s.metal.assign(0.25);
}

export function wallSkin(at, s, kind, wear, storey, noise) {
  const is = (name) => kind.equal(uint(WALLS.indexOf(name)));
  If(is('brick'), () => brick(at, s, noise))
    .ElseIf(is('stone'), () => stone(at, s, noise))
    .ElseIf(is('clapboard'), () => clapboard(at, s, noise, wear))
    .ElseIf(is('board'), () => board(at, s, noise))
    .ElseIf(is('timber'), () => timber(at, s, noise))
    .ElseIf(is('tile'), () => tile(at, s, noise))
    .ElseIf(is('render'), () => render(at, s, noise, wear))
    .ElseIf(is('concrete'), () => concrete(at, s, noise, storey))
    .ElseIf(is('metal'), () => metal(at, s, noise, wear))
    .Else(() => glass(s, noise));
}

export function quoins(at, colour, noise) {
  const high = 0.34;
  const row = floor(at.y.div(high));
  const long = mix(0.34, 0.56, mod(row, 2));
  const inner = cover(at.u, long, at.w.sub(long), at.fw.x);
  const seen = not(smoothstep(0.4, 1, at.fw.y.div(high)));
  const joint = not(pulse(at.y.div(high), 0.03, 0.97, at.fw.y.div(high)));
  const tint = colour.mul(rnd(row, at.seed).sub(0.5).mul(0.3).mul(seen).add(noise.y.mul(0.3)).add(0.85));
  return { cover: not(inner), colour: tint.mul(not(joint.mul(0.4))) };
}
