import {
  abs,
  cross,
  dFdx,
  dFdy,
  dot,
  Fn,
  float,
  floor,
  fract,
  fwidth,
  If,
  mat4,
  max,
  mix,
  mod,
  select,
  sign,
  smoothstep,
  step,
  transformNormalToView,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CAPS, PARTIES, RIBS, USES, WALLS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uFall, uSnow } from '../uniforms.js';
import { cover, frameOf, glow, inBox, lay, not, pulse, rnd, surface } from './frame.js';
import { blankFront, homeDoor, shopfront, station, workshop } from './ground.js';
import { isTrading } from './looks.js';
import { cellOf, drawLoggia, drawWindow } from './openings.js';
import { ghostSign, mural } from './paint.js';
import { inFragment } from './record.js';
import { ribPanels, ribs } from './ribs.js';
import { roofSkin } from './roof.js';
import { shapeOf } from './shape.js';
import { quoins, wallSkin } from './walls.js';

const SNOW = vec3(0.86, 0.9, 0.96);
const LAMPLIGHT = vec3(1, 0.66, 0.36);
const STONE = rgb('#8d877a');
const flag = (test) => select(test, 1, 0);

function weather(lot, at, s, { plain, noise, wide, wear }) {
  const y = at.y;
  const soot = smoothstep(0.42, 0.8, wide.x).mul(wear).mul(0.42);
  const washed = smoothstep(0.55, 0.85, at.rain.x)
    .mul(smoothstep(-7, 0, y.sub(lot.eaves)))
    .mul(wear);
  s.colour.mulAssign(not(soot).mul(not(washed.mul(0.36))));
  s.colour.mulAssign(mix(vec3(1), vec3(1.07, 1, 0.92), wide.y.sub(0.5).mul(wear)));
  const grey = dot(s.colour, vec3(0.3, 0.59, 0.11));
  s.colour.assign(mix(s.colour, vec3(1.04, 1, 0.95).mul(grey), wear.mul(0.2).add(0.08)));
  const height = y.add(noise.x.mul(0.5)).add(wide.w.mul(0.7)).toVar();
  const damp = smoothstep(1.45, 0.45, height);
  s.colour.mulAssign(not(damp.mul(wear.mul(0.35).add(0.16))));
  const salt = smoothstep(0.55, 0.85, height)
    .mul(smoothstep(1.35, 0.95, height))
    .mul(smoothstep(0.35, 0.7, noise.y));
  s.colour.assign(mix(s.colour, rgb('#c9c3b6'), salt.mul(uSnow.mul(0.35).add(0.12)).mul(plain)));
  const splash = smoothstep(0.35, 0, y).mul(0.3);
  s.colour.mulAssign(not(splash));
}

function repair(lot, at, s, base, { noise, amount, salt }) {
  const a = rnd(at.seed, salt);
  const b = rnd(at.seed, salt + 3.7);
  const mid = vec2(at.w.mul(a.mul(0.7).add(0.15)), lot.eaves.mul(b.mul(0.6).add(0.2)));
  const size = vec2(b.mul(1.6).add(0.9), a.mul(1.7).add(0.7));
  const brickwork = vec2(floor(at.u.div(0.225)).mul(0.225), floor(at.y.div(0.228)).mul(0.228));
  const away = abs(brickwork.sub(mid)).div(size);
  const edge = max(away.x, away.y).add(rnd(brickwork.x.mul(7.1), brickwork.y.mul(3.3)).mul(0.35));
  const inside = step(edge, 1)
    .mul(amount)
    .mul(
      not(smoothstep(0.3, 0.8, at.px))
        .mul(0.6)
        .add(0.4),
    );
  const fresh = mix(vec3(1.3, 1.12, 0.98), vec3(0.72, 0.76, 0.8), step(0.6, fract(a.mul(7.9))));
  s.colour.assign(mix(s.colour, s.colour.mul(fresh).add(base.mul(0.05)).mul(noise.y.mul(0.16).add(0.92)), inside));
}

function crown(lot, at, s, cell, trim) {
  const down = lot.eaves.sub(at.y).toVar();
  const is = (name) => flag(lot.is('cap', CAPS, name));
  const fw = at.fw;
  const fine = not(smoothstep(0.12, 0.4, at.px));
  const zone = cell.front.mul(step(0, down)).toVar();
  const line = (a, b, tilt = 0.15) =>
    lay(s, trim.mul(at.noise.y.mul(0.2).add(0.86)), cover(down, a, b, fw.y).mul(zone), {
      rough: 0.88,
      tilt: vec2(0, tilt),
    });
  const ornate = not(is('plain')).toVar();
  const under = mix(float(0.22), at.sunSlope.y.mul(lot.overhang).min(1.6), at.sunlit).mul(step(0.05, lot.overhang));
  If(ornate.mul(zone).greaterThan(0.5).and(down.lessThan(1.1)), () => {
    line(0, 0.1);
    line(0.62, 0.72);
    const dent = pulse(at.u.div(0.26), 0.2, 0.75, fw.x.div(0.26))
      .mul(cover(down, 0.1, 0.28, fw.y))
      .mul(is('dentils'));
    const bracket = pulse(at.u.div(0.82), 0.36, 0.6, fw.x.div(0.82))
      .mul(cover(down, 0.08, 0.6, fw.y))
      .mul(is('brackets'));
    const behind = max(
      cover(down, 0.1, 0.28, fw.y).mul(is('dentils')),
      cover(down, 0.08, 0.6, fw.y).mul(is('brackets')),
    );
    s.colour.mulAssign(not(behind.mul(zone).mul(0.34)));
    lay(s, trim.mul(0.92), max(dent, bracket).mul(zone).mul(fine), { rough: 0.85 });
  });
  s.colour.mulAssign(not(cover(down, 0, under, max(fw.y, 0.1)).mul(0.48)));
  const icy = step(rnd(at.seed, 88), 0.45).mul(uSnow).mul(step(0.05, lot.overhang));
  If(icy.greaterThan(0.01).and(down.lessThan(0.9)).and(down.greaterThan(-0.05)), () => {
    const x = at.u.div(0.13);
    const long = rnd(floor(x), at.seed).pow(2).mul(0.75).add(0.05);
    const taper = not(down.div(long)).max(0).mul(0.3);
    const drop = cover(fract(x).sub(0.5), taper.negate(), taper, fw.x.div(0.13)).mul(icy).mul(step(0, down));
    lay(s, rgb('#c9d6e0'), drop.mul(0.85), { rough: 0.15 });
  });
}

function partyWall(lot, at, s, { noise, wide, seed }) {
  const is = (name) => flag(lot.is('party', PARTIES, name));
  const high = lot.eaves;
  const parged = smoothstep(0.52, 0.6, wide.z.mul(0.75).add(noise.x.mul(0.25))).mul(step(0.35, rnd(seed, 12)));
  lay(s, rgb('#9a9386').mul(noise.y.mul(0.4).add(0.7)), parged.mul(0.8), { rough: 0.95 });
  If(lot.is('party', PARTIES, 'scar'), () => {
    const top = high.mul(rnd(seed, 23).mul(0.2).add(0.72));
    const peak = at.w.mul(0.5);
    const roofline = top.sub(abs(at.u.sub(peak)).mul(0.62)).toVar();
    const inside = cover(at.y, -1, roofline, at.fw.y);
    const line = cover(abs(at.y.sub(roofline)), -1, 0.11, at.fw.y);
    const paper = mix(rgb('#a3917a'), rgb('#8a9a92'), step(0.5, rnd(floor(at.y.div(2.9)), seed)));
    lay(s, paper.mul(noise.x.mul(0.5).add(0.6)), inside.mul(0.42), { rough: 0.95 });
    lay(s, rgb('#3c3631'), line.mul(0.75));
    const flue = inBox(at.u, at.y, peak.add(0.6), peak.add(1.15), float(0), roofline.add(1.6), at.fw);
    lay(s, rgb('#4b423b'), flue.mul(0.55));
  })
    .ElseIf(lot.is('party', PARTIES, 'sign'), () => {
      const sign = ghostSign(at, high, noise);
      lay(s, sign.colour.mul(noise.z.mul(0.3).add(0.72)), sign.amount.mul(step(5, at.w)));
    })
    .ElseIf(lot.is('party', PARTIES, 'mural'), () => {
      const art = mural(at, high);
      lay(s, art.colour.mul(noise.y.mul(0.2).add(0.75)), art.amount.mul(step(4, at.w)));
    });
  const pipe = at.u.sub(at.w.mul(rnd(seed, 41).mul(0.6).add(0.2)));
  lay(
    s,
    rgb('#55585a'),
    cover(pipe, -0.06, 0.06, at.fw.x)
      .mul(step(0.5, rnd(seed, 43)))
      .mul(not(is('mural'))),
    { rough: 0.6 },
  );
}

function ivy(lot, at, s, noise, wide, bare) {
  const leaf = at.grain(13, 11, 4);
  const tall = lot.eaves.mul(rnd(at.seed, 71).mul(0.5).add(0.45));
  const root = at.w.mul(rnd(at.seed, 72));
  const reach = abs(at.u.sub(root)).div(tall.mul(0.55)).add(at.y.div(tall).pow(2).mul(0.8));
  const body = wide.x.mul(0.5).add(noise.x.mul(0.35)).add(leaf.x.mul(0.35)).sub(reach.mul(0.42)).sub(0.24);
  const spread = smoothstep(0, 0.05, body).mul(bare).toVar();
  const green = mix(rgb('#34482a'), rgb('#728547'), leaf.y);
  const red = mix(rgb('#6e2a1e'), rgb('#b0632c'), leaf.y);
  const leaves = mix(green, red, uFall.mul(0.85)).mul(leaf.z.mul(0.9).add(0.4));
  const thin = mix(1, step(0.62, leaf.x).mul(0.6), uSnow);
  s.colour.mulAssign(not(smoothstep(-0.06, 0, body).mul(0.25).mul(bare)));
  lay(s, mix(leaves, rgb('#4d4038'), uSnow), spread.mul(thin), { rough: 0.9, tilt: leaf.zw.sub(0.5).mul(0.9) });
}

function wallSide(lot, at, s, noise, wide) {
  const cell = cellOf(lot, at);
  const wear = lot.num('wear', 1 / 255).toVar();
  at.wear = wear;
  const trim = lot.colour('trim').toVar();
  const doorColour = lot.colour('door').toVar();
  const foot = not(cell.party).mul(step(at.y, lot.ground)).toVar();
  const low = cell.front.mul(foot).toVar();
  const raised = lot
    .on('raised')
    .mul(step(lot.ground.add(cell.top.sub(1).mul(lot.storey)), at.y))
    .toVar();
  const kind = select(
    foot.greaterThan(0.5),
    lot.whole('baseWall'),
    select(raised.greaterThan(0.5), lot.whole('topWall'), lot.whole('bodyWall')),
  ).toVar();
  const paint = mix(mix(lot.colour('wall'), lot.colour('top'), raised), lot.colour('base'), foot).toVar();
  s.colour.assign(paint.mul(mix(1, 0.86, cell.party)));
  wallSkin(at, s, kind, wear, lot.storey, noise);
  const masonry = flag(kind.lessThan(uint(2)));
  repair(lot, at, s, paint, {
    noise,
    amount: max(lot.on('patch'), cell.party.mul(step(0.4, rnd(at.seed, 6)))).mul(masonry),
    salt: 5.3,
  });
  const close = not(smoothstep(0.006, 0.024, at.px))
    .mul(step(float(kind), WALLS.indexOf('glass') - 0.5))
    .toVar();
  If(close.greaterThan(0.01), () => {
    const fine = at.grain(39, 33, 2);
    s.colour.mulAssign(fine.x.add(fine.y.mul(0.6)).sub(0.8).mul(0.3).mul(close).add(1));
    s.tilt.addAssign(fine.zw.sub(0.5).mul(0.12).mul(close));
  });
  weather(lot, at, s, { plain: masonry.max(0.4), noise, wide, wear });

  const far = smoothstep(0.4, 1.1, max(at.fw.x.div(cell.bay), at.fw.y.div(lot.storey))).toVar();
  const trimmed = mix(trim, STONE, flag(lot.is('ribs', RIBS, 'porch'))).toVar();

  If(cell.party.greaterThan(0.5), () => {
    partyWall(lot, at, s, { noise, wide, seed: at.seed });
  }).Else(() => {
    const id = vec2(cell.index.mul(3.1).add(at.seed), cell.level.mul(1.7).add(at.seed.mul(0.37))).toVar();
    ribPanels(lot, at, s, cell, trim);
    const corner = quoins(at, trimmed, noise);
    lay(s, corner.colour, corner.cover.mul(lot.on('quoins')).mul(not(cell.party)), { rough: 0.92 });
    const course = cover(cell.v, -0.08, 0.1, at.fw.y).mul(step(0.5, cell.level)).mul(not(cell.party));
    const banded = max(
      lot.on('courses'),
      step(cell.level, 1.5).mul(flag(lot.whole('baseWall').notEqual(lot.whole('bodyWall')))),
    );
    lay(s, trimmed.mul(noise.y.mul(0.2).add(0.85)), course.mul(banded), { rough: 0.9, tilt: vec2(0, 0.2) });
    s.colour.mulAssign(
      not(cover(cell.v, -0.24, -0.08, at.fw.y).mul(step(0.5, cell.level)).mul(not(cell.party)).mul(banded).mul(0.3)),
    );

    const attic = lot.on('attic').mul(step(at.side, 0.5)).mul(step(lot.eaves, at.y)).toVar();
    const isUse = (name) => lot.is('use', USES, name);
    const use = lot.whole('use');
    const sells = flag(use.greaterThan(uint(0)).and(use.lessThan(uint(USES.indexOf('workshop')))));
    const idle = sells.mul(not(isTrading(lot, cell.unit.rank)));
    const homely = max(max(flag(isUse('home')), cell.court), idle).toVar();
    const { isFlat } = cell.unit;
    const beside = isTrading(lot, cell.unit.rank.sub(1).max(0));
    const isDoorBay = max(cell.unit.isDoorBay.mul(homely).mul(mix(1, beside, idle)), isFlat).toVar();
    const onGround = step(cell.level, 0.5).toVar();
    const loggia = cell.open.toVar();
    const blindHere = step(abs(lot.num('blindSide').sub(at.side)), 0.5)
      .mul(step(abs(lot.num('blindStorey').sub(cell.level)), 0.5))
      .mul(step(abs(lot.num('blindBay').sub(cell.index)), 0.5))
      .mul(not(onGround))
      .toVar();
    const between = step(0, cell.inner).mul(step(cell.inner, cell.bays.mul(cell.bay)));
    const usual = not(loggia)
      .mul(not(blindHere))
      .mul(between)
      .mul(mix(1, homely.mul(not(isDoorBay)), onGround));
    const framePaint = mix(trim.mul(0.92), rgb('#34383a'), step(0.55, rnd(at.seed.sub(at.side.mul(41)), 27)));
    const pane = (o) => drawWindow(lot, at, s, cell, { frameColour: framePaint, trim, kind, far: float(0), ...o });

    If(blindHere.mul(cover(cell.dx, cell.wide.mul(-0.5), cell.wide.mul(0.5), at.fw.x)).greaterThan(0.5), () => {
      const filled = cover(cell.v, lot.sill, lot.sill.add(cell.high), at.fw.y);
      s.colour.mulAssign(mix(vec3(1), vec3(0.78, 0.74, 0.72), filled));
      s.colour.mulAssign(
        not(cover(cell.v, lot.sill.add(cell.high).sub(0.14), lot.sill.add(cell.high), at.fw.y).mul(0.4)),
      );
    });
    If(loggia.greaterThan(0.5), () => {
      drawLoggia(lot, at, s, cell, {
        timbered: max(cell.court, flag(lot.whole('ribs').greaterThan(uint(0)))),
        trim: framePaint,
        far,
        id,
      });
    })
      .ElseIf(low.mul(not(homely)).mul(not(isFlat)).greaterThan(0.5), () => {
        If(isUse('workshop'), () => {
          workshop(lot, at, s, cell, { trim, colour: doorColour, pane });
        })
          .ElseIf(isUse('station'), () => station(lot, at, s, cell))
          .ElseIf(isUse('blank'), () => blankFront(at, s))
          .Else(() => shopfront(lot, at, s, cell, { trim, doorColour }));
      })
      .ElseIf(max(usual, attic).greaterThan(0.001), () => {
        pane({
          amount: max(usual.mul(step(at.y, lot.eaves)), attic),
          dx: mix(cell.dx, at.u.sub(at.w.mul(0.5)), attic),
          v: mix(cell.v, at.y.sub(lot.eaves), attic),
          wide: mix(cell.wide, 0.85, attic),
          high: mix(cell.high, 1.15, attic),
          sill: mix(lot.sill, 0.3, attic),
          far: far.mul(not(attic)),
          id,
        });
      });
    If(onGround.mul(isDoorBay).greaterThan(0.5), () => {
      homeDoor(lot, at, s, cell, { trim, colour: doorColour });
    });
    crown(lot, at, s, cell, trim);
    ribs(lot, at, s, cell, trim);
    const pipe = abs(at.u.sub(at.w.sub(0.16)));
    lay(
      s,
      rgb('#4a4e50'),
      cover(pipe, -1, 0.05, at.fw.x)
        .mul(step(0.35, rnd(at.seed, 19)))
        .mul(step(at.y, lot.eaves)),
      {
        rough: 0.6,
        tilt: vec2(at.u.sub(at.w.sub(0.16)).mul(12), 0),
      },
    );
  });
  If(lot.is('party', PARTIES, 'ivy'), () => {
    ivy(
      lot,
      at,
      s,
      noise,
      wide,
      not(smoothstep(0.02, 0.2, s.light.length()))
        .mul(smoothstep(0.45, 0.65, s.rough))
        .mul(not(low)),
    );
  });
  s.colour.assign(
    mix(
      s.colour,
      SNOW,
      smoothstep(0.32, 0.05, at.y.add(noise.x.mul(0.3)))
        .mul(uSnow)
        .mul(0.75),
    ),
  );
}

function topperSkin(lot, at, s, noise) {
  If(lot.on('masonryTopper').greaterThan(0.5), () => {
    s.colour.assign(mix(rgb('#7a4a3a'), rgb('#8a8375'), step(0.7, lot.seed)));
    wallSkin(at, s, uint(WALLS.indexOf('brick')), float(0.6), lot.storey, noise);
    s.colour.mulAssign(0.8);
  })
    .ElseIf(lot.num('topperHeight', 0.1).greaterThan(2.8), () => {
      s.colour.assign(rgb('#6b5240'));
      wallSkin(at, s, uint(WALLS.indexOf('timber')), float(0.6), lot.storey, noise);
      s.colour.mulAssign(pulse(at.y.div(0.8), 0.08, 1, at.fw.y.div(0.8)).mul(0.5).add(0.5));
    })
    .Else(() => {
      s.colour.assign(mix(rgb('#7d7a72'), lot.colour('wall'), 0.35));
      wallSkin(at, s, uint(WALLS.indexOf('metal')), float(0.5), lot.storey, noise);
    });
}

export function makeSkin() {
  const mat = new THREE.MeshStandardNodeMaterial();
  const { place, spot, part } = shapeOf();
  const lot = inFragment();
  mat.positionNode = place;

  const skin = Fn(() => {
    const at = frameOf(lot, spot, part);
    const loose = step(3.5, part).toVar();
    const raw = cross(dFdx(spot), dFdy(spot)).toVar();
    at.wide = fwidth(spot).toVar();
    const noise = mix(
      at.grain(1.7, 1.7),
      at.flatGrain(spot.x.add(spot.y.mul(0.4)), spot.z.add(spot.y.mul(0.3)), 0.8),
      loose,
    ).toVar();
    const wide = at.grain(0.17, 0.14, 7).toVar();
    at.rain = at.grain(4.2, 0.17, 3).toVar();
    at.noise = noise;
    const s = surface(vec3(0.5));
    const normal = vec3(0, 1, 0).toVar();
    const shade = float(1).toVar();
    If(loose.lessThan(0.5), () => {
      wallSide(lot, at, s, noise, wide);
      const facesZ = mod(at.side, 2).lessThan(0.5);
      const turn = select(at.side.lessThan(1.5), -1, 1).toVar();
      const out = select(facesZ, vec3(0, 0, turn), vec3(turn.negate(), 0, 0));
      const right = select(facesZ, vec3(turn, 0, 0), vec3(0, 0, turn));
      normal.assign(
        out
          .add(right.mul(s.tilt.x))
          .add(vec3(0, s.tilt.y, 0))
          .normalize(),
      );
      shade.assign(smoothstep(-2, 15, at.y).mul(0.45).add(0.55));
    }).Else(() => {
      const n = raw.normalize().toVar();
      n.mulAssign(sign(dot(n, at.eyeLocal)).negate());
      If(part.lessThan(4.5), () => roofSkin(lot, at, s, spot, n, noise)).Else(() => {
        topperSkin(lot, at, s, noise);
        lay(s, SNOW, uSnow.mul(step(0.7, n.y)));
      });
      normal.assign(n);
    });
    const spill = smoothstep(5.5, 0.5, at.y).mul(not(loose)).mul(0.24);
    const night = vec3(0.42, 0.52, 0.8).mul(0.17).add(LAMPLIGHT.mul(spill));
    s.light.addAssign(s.colour.mul(night).mul(glow.dusk).mul(shade).mul(step(0.35, s.rough)));
    return mat4(
      vec4(s.colour.clamp(0, 1), mix(s.rough, max(s.rough, step(0.35, s.rough)), glow.dusk)),
      vec4(s.light, s.metal),
      vec4(normal, shade),
      vec4(0),
    );
  })().toVar();

  const n = skin.element(2).xyz;
  const turned = vec3(n.x.mul(lot.cos).sub(n.z.mul(lot.sin)), n.y, n.x.mul(lot.sin).add(n.z.mul(lot.cos)));
  mat.normalNode = transformNormalToView(turned.normalize());
  mat.colorNode = skin.element(0).xyz;
  mat.roughnessNode = skin.element(0).w;
  mat.emissiveNode = skin.element(1).xyz;
  mat.metalnessNode = skin.element(1).w;
  mat.aoNode = skin.element(2).w;
  return mat;
}
