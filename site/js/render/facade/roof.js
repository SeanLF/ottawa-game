import {
  abs,
  float,
  floor,
  fract,
  If,
  max,
  mix,
  mod,
  select,
  sin,
  smoothstep,
  step,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { ROOFINGS, ROOFS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uFall, uSnow } from '../uniforms.js';
import { cover, glow, inBox, lay, not, pulse, rnd } from './frame.js';
import { drawPane } from './glass.js';

const SNOW = vec3(0.86, 0.9, 0.96);

function gravel(at, s, noise, spot) {
  const patch = step(0.66, rnd(floor(spot.x.div(3.1)).add(at.seed), floor(spot.z.div(2.7))));
  s.colour.mulAssign(
    noise.x
      .mul(0.35)
      .add(noise.y.mul(0.3))
      .add(0.65)
      .mul(not(patch.mul(0.16))),
  );
  const pond = smoothstep(0.6, 0.9, noise.z);
  s.colour.mulAssign(not(pond.mul(0.14)));
  s.rough.assign(mix(0.95, 0.7, pond));
}

function garden(s, noise, spot) {
  const path = max(cover(spot.x, -0.5, 0.5, 0.2), cover(spot.z, -0.5, 0.5, 0.2));
  const summer = mix(rgb('#5b6f3c'), rgb('#7d8a4c'), noise.x);
  const green = mix(summer, mix(rgb('#8f7a3e'), rgb('#7c4f2c'), noise.y), uFall.mul(0.7));
  s.colour.assign(mix(green.mul(noise.y.mul(0.5).add(0.55)), rgb('#94897a'), path));
}

function sheets(s, along, down, fw, noise, metal) {
  const pitch = 0.46;
  const cell = floor(along.div(pitch));
  const seam = not(pulse(along.div(pitch), 0.05, 0.95, fw.x.div(pitch)));
  const tint = rnd(cell, floor(down.div(3.3)))
    .sub(0.5)
    .mul(0.2);
  const seen = not(smoothstep(0.3, 0.9, fw.x.div(pitch)));
  s.colour.mulAssign(tint.mul(seen).add(noise.y.mul(0.24)).add(0.88));
  s.colour.mulAssign(not(seam.mul(0.38)));
  s.rough.assign(0.5);
  s.metal.assign(metal);
}

function slates(s, along, down, fw, noise) {
  const high = 0.24;
  const row = floor(down.div(high));
  const x = along.div(0.3).add(mod(row, 2).mul(0.5));
  const seen = not(smoothstep(0.3, 0.9, max(fw.y.div(high), fw.x.div(0.3))));
  const id = rnd(floor(x), row);
  const joint = not(pulse(x, 0.03, 0.97, fw.x.div(0.3)).mul(pulse(down.div(high), 0, 0.88, fw.y.div(high))));
  s.colour.mulAssign(id.sub(0.5).mul(0.5).mul(seen).add(noise.x.mul(0.2)).add(0.9));
  s.colour.mulAssign(not(joint.mul(0.42)));
  s.rough.assign(0.78);
}

function plates(s, along, down, fw, noise) {
  const p = vec2(along.add(down), along.sub(down)).div(0.62);
  const wide = max(fw.x, fw.y).div(0.45);
  const id = rnd(floor(p.x), floor(p.y));
  const seen = not(smoothstep(0.3, 0.9, wide));
  const face = pulse(p.x, 0.05, 1, wide).mul(pulse(p.y, 0.05, 1, wide));
  s.colour.mulAssign(id.sub(0.5).mul(0.3).mul(seen).add(noise.y.mul(0.2)).add(0.9).mul(face.mul(0.35).add(0.65)));
  s.rough.assign(0.48);
  s.metal.assign(0.3);
}

export function roofSkin(lot, at, s, spot, n, noise) {
  const kind = (name) => lot.is('roofKind', ROOFS, name);
  const laid = (name) => lot.whole('roofing').equal(uint(ROOFINGS.indexOf(name)));
  const trim = lot.colour('trim');
  const steep = not(abs(n.y).pow(2)).max(0.0001).sqrt().toVar();
  const facesX = step(abs(n.z), abs(n.x)).toVar();
  const along = mix(spot.x, spot.z, facesX).toVar();
  const rise = spot.y.sub(lot.eaves).toVar();
  const down = rise.div(max(steep, 0.12)).toVar();
  const fw = vec2(max(mix(at.wide.x, at.wide.z, facesX), 0.001), max(at.fw.y.div(max(steep, 0.12)), 0.001)).toVar();
  s.colour.assign(lot.colour('roof'));
  If(laid('garden'), () => garden(s, noise, spot))
    .ElseIf(laid('gravel'), () => gravel(at, s, noise, spot))
    .ElseIf(laid('seam'), () => sheets(s, along, down, fw, noise, 0.3))
    .ElseIf(laid('slate'), () => slates(s, along, down, fw, noise))
    .ElseIf(laid('plates'), () => plates(s, along, down, fw, noise))
    .ElseIf(laid('copper'), () => {
      sheets(s, along, down, fw, noise, 0.1);
      const run = smoothstep(0.55, 0.85, noise.w);
      s.colour.assign(mix(s.colour, rgb('#5e5240'), run.mul(0.4)));
    })
    .Else(() => {
      s.colour.mulAssign(
        sin(along.mul(70))
          .mul(0.12)
          .mul(not(smoothstep(0.02, 0.06, fw.x)))
          .add(noise.x.mul(0.3))
          .add(0.82),
      );
      s.colour.assign(mix(s.colour, rgb('#7a4a30'), smoothstep(0.6, 0.85, noise.z).mul(0.6)));
      s.metal.assign(0.25);
    });

  const flat = select(kind('flat'), 1, 0).toVar();
  const upright = smoothstep(0.35, 0.2, abs(n.y)).toVar();
  const coping = flat.mul(step(0, rise)).toVar();
  lay(s, trim.mul(noise.y.mul(0.25).add(0.75)), coping, { rough: 0.88 });
  lay(s, lot.colour('wall').mul(0.72), flat.mul(upright).mul(step(rise, 0)), { rough: 0.9 });
  const fascia = not(flat)
    .mul(upright)
    .mul(step(rise, 0.3).max(select(kind('gable').or(kind('facing')).or(kind('shed')), 1, 0)));
  const sawtooth = select(kind('saw'), 1, 0).mul(upright).mul(facesX).toVar();
  lay(s, trim.mul(0.78), fascia.mul(not(sawtooth)), { rough: 0.8 });
  lay(s, trim.mul(0.5), step(n.y, -0.2), { rough: 0.9 });

  const curb = select(kind('mansard').or(kind('bellcast')), 1, 0)
    .mul(smoothstep(0.82, 0.7, n.y))
    .mul(step(0.2, n.y))
    .toVar();
  const pane = max(curb, sawtooth).toVar();
  If(pane.greaterThan(0.01), () => {
    const pitch = mix(float(2.7), float(1), sawtooth);
    const id = vec2(floor(along.div(pitch)).add(at.seed), 17.3);
    const x = fract(along.div(pitch)).sub(0.5).mul(pitch).toVar();
    const edge = mix(lot.width, lot.depth, facesX).mul(0.5);
    const inside = step(abs(along).add(1), edge).mul(pane);
    const low = mix(select(kind('bellcast'), lot.rise.mul(0.34), 0.35), 0.4, sawtooth);
    const high = mix(lot.rise.mul(0.5).min(1.35), lot.rise.sub(0.7), sawtooth).toVar();
    const half = mix(float(0.46), float(0.47), sawtooth);
    const y = rise.sub(low).toVar();
    const cheek = inBox(x, y, half.negate().sub(0.16), half.add(0.16), float(-0.12), high.add(0.22), fw).mul(inside);
    lay(s, trim.mul(0.86), cheek.mul(not(sawtooth)), { rough: 0.8 });
    lay(
      s,
      s.colour.mul(0.45),
      inBox(x, y, half.add(0.16), half.add(0.34), float(-0.1), high.add(0.1), fw).mul(inside).mul(not(sawtooth)),
    );
    const hole = inBox(x, y, half.negate(), half, float(0), high, fw).mul(inside).toVar();
    lay(s, rgb('#4a4d4f'), hole);
    drawPane(at, s, hole, {
      x,
      y,
      wide: half.mul(2),
      high,
      room: float(3),
      storey: float(2.6),
      sill: float(0.7),
      id,
      lit: step(rnd(id.x, 3.9), mix(0.4, 0.15, glow.late)),
      frame: float(0.05),
      bars: vec4(2, 2, 0, 0.018),
    });
    lay(
      s,
      SNOW,
      inBox(x, y, half.negate().sub(0.2), half.add(0.2), high.add(0.2), high.add(0.34), fw).mul(inside).mul(uSnow),
    );
  });

  const slid = mix(noise.x.mul(0.6).add(noise.z.mul(0.4)), 1, smoothstep(0.75, 0.97, n.y));
  const lies = smoothstep(0.3, 0.42, slid.mul(smoothstep(0.25, 0.7, n.y))).mul(uSnow);
  lay(s, SNOW.mul(noise.y.mul(0.1).add(0.92)), lies.mul(not(pane.mul(0.7))), { rough: 0.96, metal: 0 });
}
