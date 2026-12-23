import * as THREE from 'three/webgpu';
import {
  pass,
  vec3,
  vec4,
  float,
  uniform,
  attribute,
  positionGeometry,
  positionWorld,
  step,
  fract,
  mix,
  floor,
  cameraPosition,
  length,
  smoothstep,
} from 'three/tsl';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { LightingSystem } from './lighting.js';
import { createPostProcessing } from './post-processing.js';
import { cityUniforms, uSnow, uFall, uSpring, uClock } from './uniforms.js';
import { makeNearTrees, makeNearFolk } from './life.js';
import { makeHills } from './hills.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import {
  gunzip,
  rng,
  makeLife,
  makeDistricts,
  makeCulture,
  makeAirport,
  makeBridges,
  arch,
  makeBuildings,
  makeGround,
  makeTrees,
  ribbons,
  tramMaterial,
  crowd,
  lotsNear,
  rgb,
  noise,
  hash,
  std,
  snowOn,
} from './city.js';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const phone = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 820,
  say = (t, p) => {
    $('#load p').textContent = t;
    $('#load i').style.width = p + '%';
    return new Promise((r) => setTimeout(r, 20));
  };
async function get(url, from, to) {
  const r = await fetch(url);
  if (!r.ok) throw Error(url + ' ' + r.status);
  const rd = r.body.getReader(),
    c = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    c.push(value);
    n += value.length;
    $('#load i').style.width = from + (to - from) * Math.min(1, n / (url.includes('city') ? 7.2e6 : 1.3e6)) + '%';
  }
  return JSON.parse(await new Blob(c).text());
}

async function start() {
  let ultra = false,
    slow = 0,
    q = phone ? 0.7 : 1;
  const clock = uniform(0);
  await say('Fetching the plan', 4);
  const [G, HL, D] = await Promise.all([get('data/ground.json', 4, 6), get('data/hills.json', 6, 8), get('data/city.json', 8, 45)]),
    S = G.stats,
    nf = (n) => n.toLocaleString('en-CA');
  const [bld, tree, blk, bo, bp, bi, cx, gt, bd] = await Promise.all(
    ['bld', 'tree', 'blk', 'bo', 'bp', 'bi', 'cx', 'gt', 'bd'].map((k) => gunzip(D[k])),
  );
  const V16 = new Uint16Array(blk),
    O32 = new Uint32Array(bo),
    I16 = new Uint16Array(bi),
    CX = new Uint16Array(cx),
    park = new Uint8Array(bp),
    nB = D.n[2],
    [ox, oz] = D.o;
  const GT = new Uint16Array(gt),
    gateOf = (i) => {
      const o = i * 4;
      return GT[o] || GT[o + 1] || GT[o + 2]
        ? [GT[o] / 2 + ox, GT[o + 1] / 2 + oz, GT[o + 2] / 2 + ox, GT[o + 3] / 2 + oz]
        : null;
    };
  const dist = new Uint8Array(bd),
    B = {
      n: nB,
      dist,
      gate: gateOf,
      park,
      cache: [],
      paths: [],
      ring(i) {
        if (this.cache[i]) return this.cache[i];
        const a = [];
        for (let k = O32[i]; k < O32[i + 1]; k++) a.push(V16[k * 2] / 2 + ox, V16[k * 2 + 1] / 2 + oz);
        return (this.cache[i] = a);
      },
      at: (i) => [CX[i * 2] / 2 + ox, CX[i * 2 + 1] / 2 + oz],
    };
  B.inside = (b, x, z, m) => {
    const P = B.ring(b);
    let c = false,
      d = 1e9;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const ax = P[j],
        az = P[j + 1],
        bx = P[i],
        bz = P[i + 1];
      if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) c = !c;
      const dx = bx - ax,
        dz = bz - az,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return c && d > m;
  };
  B.venue = new Map();
  {
    const free = [];
    for (let i = 0; i < nB; i++) if (park[i] === 3) free.push(i);
    for (const v of G.venues) {
      let k = -1,
        bd = 60;
      for (const i of free) {
        const [x, z] = B.at(i),
          e = Math.hypot(x - v[2], z - v[3]);
        if (e < bd) (bd = e), (k = i);
      }
      if (k >= 0) B.venue.set(k, v);
    }
  }
  await say('Raising the sky', 50);
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: location.hash === '#webgl' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio, phone ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  await renderer.init();
  $('#view').append(renderer.domElement);
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 5, 90000),
    light = new LightingSystem(scene, renderer);
  light.sunLight.shadow.normalBias = 0.5;
  light.sunLight.shadow.bias = -0.0004;
  if (phone) light.sunLight.shadow.mapSize.set(1024, 1024);
  await say('Laying out blocks, parks and quays', 56);
  const rings = [],
    squares = [];
  for (let i = 0; i < nB; i++)
    (park[i] >= 2 || (dist[i] && !park[i] && G.districts[dist[i] - 1][4]) ? squares : rings).push([B.ring(i)]);
  scene.add(makeGround(G, rings, squares), makeLife(B), makeBridges(G));
  const quarters = makeDistricts(G, B);
  const airport = makeAirport(G.aero);
  scene.add(quarters, makeCulture(G), airport);
  const trackMat = tramMaterial(),
    tracks = ribbons(
      G.trams.map((t) => t.p),
      6.6,
      0.34,
      trackMat,
    );
  scene.add(tracks);
  const pathMat = std(snowOn(mix(rgb('#a34a35'), rgb('#c9bda8'), step(1.9, attribute('uv', 'vec2').x.abs())), 0.3));
  scene.add(ribbons([G.ride], 2.8, 0.42, pathMat), ribbons(G.edge, 4.6, 0.4, pathMat));
  {
    const L = [];
    for (let i = 0; i < nB; i++) {
      const p = gateOf(i);
      if (!p) continue;
      const [x0, z0, x1, z1] = p,
        [mx, mz] = [CX[i * 2] / 2 + ox, CX[i * 2 + 1] / 2 + oz],
        a = [];
      for (let t = 0; t <= 1.001; t += 0.125) {
        const u = 1 - t,
          k = 2 * u * t * 0.7;
        a.push(x0 * u + x1 * t + (mx - (x0 + x1) / 2) * k * 2, z0 * u + z1 * t + (mz - (z0 + z1) / 2) * k * 2);
      }
      B.paths[i] = a;
      L.push(a);
    }
    const m = std(snowOn(mix(rgb('#cbbb9d'), rgb('#bba98a'), noise(positionWorld.xz.mul(0.8))), 0.45));
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    scene.add(ribbons(L, 2.1, 0.29, m));
  }
  await say(`Building ${nf(S.lots)} buildings`, 64);
  const city = makeBuildings(D, bld);
  scene.add(city);
  await say(`Planting ${nf(Math.round(S.trees / 1e5) * 1e5)} trees`, 74);
  const trees = makeTrees(D, G, tree, B);
  scene.add(trees);
  await say('Starting the trams', 90);

  // ----- landmarks beyond the lot system
  const solid = (g, node, x, y, z, ry = 0, rough = 0.8) => {
    const m = new THREE.Mesh(g, std(node, rough));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const copper = snowOn(rgb('#6fa592'), 0.5),
    stone = rgb('#a8926c'),
    X = G.extra;
  if (X.library) {
    const [x, z, r] = X.library;
    solid(new THREE.CylinderGeometry(r, r, 16, 16), stone, x, 8, z);
    solid(new THREE.CylinderGeometry(r * 0.62, r * 0.7, 14, 16), stone, x, 22, z);
    solid(new THREE.ConeGeometry(r * 0.82, 24, 16), copper, x, 40, z);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      solid(new THREE.ConeGeometry(1.5, 9, 4), stone, x + Math.cos(a) * r, 20, z + Math.sin(a) * r);
    }
  }
  if (X.peace) {
    const [x, z] = X.peace,
      clock = solid(new THREE.BoxGeometry(11.6, 5.6, 11.6), stone, x, 64, z, -X.peace[2]);
    for (const [dx, dz, ry] of [
      [0, 5.95, 0],
      [0, -5.95, Math.PI],
      [5.95, 0, Math.PI / 2],
      [-5.95, 0, -Math.PI / 2],
    ]) {
      const f = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 24),
        new THREE.MeshStandardNodeMaterial({ color: '#f5efdc', emissive: '#ffe7b0', emissiveIntensity: 0.5 }),
      );
      f.position.set(dx, 0, dz);
      f.rotation.y = ry;
      clock.add(f);
    }
    solid(new THREE.CylinderGeometry(0.15, 0.25, 14, 6), rgb('#d8d2c4'), x, 98, z);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardNodeMaterial({ side: 2 }));
    flag.material.colorNode = mix(
      rgb('#d3202a'),
      vec3(0.95),
      step(0.25, attribute('uv', 'vec2').x).mul(step(attribute('uv', 'vec2').x, 0.75)),
    );
    flag.position.set(x + 3, 103, z);
    scene.add(flag);
  }
  if (X.gallery) {
    const [x, z] = X.gallery;
    const g = solid(new THREE.CylinderGeometry(9, 14, 30, 8), rgb('#9fc4cc'), x + 45, 15, z + 40, 0, 0.15);
    solid(new THREE.ConeGeometry(9.5, 12, 8), rgb('#b7d8de'), x + 45, 36, z + 40, 0, 0.15);
  }
  if (X.aberdeen) {
    const [x, z, a] = X.aberdeen;
    solid(new THREE.SphereGeometry(12, 20, 10, 0, 6.3, 0, 1.6), copper, x, 15, z);
    solid(new THREE.CylinderGeometry(2, 2, 6, 8), rgb('#f1e6cf'), x, 29, z);
  }
  await say('Raising the Gatineau Hills', 84);
  const hills = await makeHills(HL, phone);
  scene.add(hills);
  const gpu = renderer.backend.isWebGPUBackend,
    nearTrees = gpu ? makeNearTrees(trees) : null,
    folk = gpu ? makeNearFolk(scene, phone ? 45 : 130) : null;
  if (nearTrees) scene.add(nearTrees);

  // ----- moving things
  const lineOf = (p) => {
    const n = p.length / 2,
      c = new Float32Array(n);
    for (let i = 1; i < n; i++) c[i] = c[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    return { p, c, len: c[n - 1] };
  };
  const at = (l, d, o) => {
    d = Math.max(0, Math.min(l.len - 0.01, d));
    let a = 0,
      b = l.c.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      l.c[m] <= d ? (a = m) : (b = m);
    }
    const t = (d - l.c[a]) / (l.c[b] - l.c[a] || 1),
      x0 = l.p[a * 2],
      z0 = l.p[a * 2 + 1],
      dx = l.p[b * 2] - x0,
      dz = l.p[b * 2 + 1] - z0,
      L = Math.hypot(dx, dz) || 1;
    o.x = x0 + dx * t;
    o.z = z0 + dz * t;
    o.dx = dx / L;
    o.dz = dz / L;
    return o;
  };
  const lines = G.trams.map((t) => lineOf(t.p)),
    fleet = [];
  lines.forEach((l, i) => {
    const n = Math.max(2, Math.round(l.len / 700));
    for (let k = 0; k < n; k++) fleet.push({ l, i, s: (k / n) * l.len * 2 });
  });
  const MOD = 4,
    tg = new THREE.BoxGeometry(2.5, 3.1, 8, 1, 1, 1),
    tm = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.1 }),
    tp = positionGeometry,
    band = step(0.05, tp.y)
      .mul(step(tp.y, 1.1))
      .mul(step(1.2, tp.x.abs().max(tp.z.abs().sub(2.75))));
  tm.colorNode = mix(mix(rgb('#c4161c'), rgb('#f4efe6'), step(1.15, tp.y)), rgb('#1d2a33'), band);
  tm.emissiveNode = vec3(1, 0.82, 0.55).mul(band).mul(cityUniforms.uInteriorGlow.sub(0.4).max(0)).mul(1.6);
  const trams = new THREE.InstancedMesh(tg, tm, fleet.length * MOD);
  trams.castShadow = true;
  trams.frustumCulled = false;
  scene.add(trams);
  const M4 = new THREE.Matrix4(),
    o1 = {},
    o2 = {};
  const tramPos = (f, t, k, o) => {
    const T = 2 * f.l.len,
      u = (f.s + t * 9) % T,
      d = u < f.l.len ? u : T - u,
      dir = u < f.l.len ? 1 : -1;
    at(f.l, d - dir * (k - 1.5) * 8.3, o);
    o.dir = dir;
    o.x -= o.dz * 1.8 * dir;
    o.z += o.dx * 1.8 * dir;
    return o;
  };
  function moveTrams(t, c) {
    let n = 0;
    const r = Math.min(6000, 1500 + c.y * 3);
    for (const f of fleet) {
      tramPos(f, t, 1.5, o1);
      if (Math.abs(o1.x - c.x) > r || Math.abs(o1.z - c.z) > r) continue;
      for (let k = 0; k < MOD; k++) {
        tramPos(f, t, k, o2);
        const a = Math.atan2(o2.dx, o2.dz);
        M4.makeRotationY(a);
        M4.setPosition(o2.x, 2.05, o2.z);
        trams.setMatrixAt(n++, M4);
      }
    }
    trams.count = n;
    trams.instanceMatrix.needsUpdate = true;
  }
  // ambulances and fire engines share the grass tracks
  const EM = 60,
    eg = new THREE.BoxGeometry(2.3, 2.7, 6.4),
    em = new THREE.MeshStandardNodeMaterial({ roughness: 0.4 }),
    stripe = step(-0.35, tp.y).mul(step(tp.y, 0.15)),
    flash = step(1.2, tp.y).mul(step(1.2, tp.z));
  em.colorNode = mix(
    mix(rgb('#f6f4ee'), rgb('#e2461d'), stripe),
    rgb('#1d2a33'),
    step(0.25, tp.y).mul(step(tp.y, 1)).mul(step(1.4, tp.z)),
  );
  em.emissiveNode = vec3(0.1, 0.35, 1)
    .mul(flash)
    .mul(step(0.5, fract(clock.mul(2.4))))
    .mul(9);
  const emer = new THREE.InstancedMesh(eg, em, EM);
  emer.castShadow = true;
  emer.frustumCulled = false;
  scene.add(emer);
  const calls = Array.from({ length: EM }, (_, i) => ({ l: lines[i % lines.length], s: i * 977 }));
  function moveCalls(t) {
    calls.forEach((c, i) => {
      const T = 2 * c.l.len,
        u = (c.s + t * 13) % T,
        d = u < c.l.len ? u : T - u,
        dir = u < c.l.len ? 1 : -1;
      if (i === 0 && mode === 'ride' && rideK === 'ambulance') {
        M4.makeRotationY(Math.atan2(head.x, head.y));
        M4.setPosition(cyclist.position.x, 1.95, cyclist.position.z);
      } else {
        at(c.l, d, o2);
        M4.makeRotationY(Math.atan2(o2.dx * dir, o2.dz * dir));
        M4.setPosition(o2.x, 1.95, o2.z);
      }
      emer.setMatrixAt(i, M4);
    });
    emer.instanceMatrix.needsUpdate = true;
  }
  // crowds near the camera
  const bcell = new Map();
  for (let i = 0; i < nB; i++) {
    const [x, z] = B.at(i),
      k = Math.floor(x / 250) * 10007 + Math.floor(z / 250);
    (bcell.get(k) ?? bcell.set(k, []).get(k)).push(i);
  }
  let crowds = [],
    cAt = new THREE.Vector3(1e9, 0, 0);
  const clear = () => {
    for (const m of crowds) {
      scene.remove(m);
      m.geometry.dispose();
    }
    crowds = [];
    folk?.set([], [], cAt);
  };
  function fillStreets(c) {
    if (c.distanceTo(cAt) < 120) return;
    cAt.copy(c);
    clear();
    const W = [],
      K = [],
      cx = Math.floor(c.x / 250),
      cz = Math.floor(c.z / 250),
      rad = phone ? 1 : ultra ? 4 : 3;
    for (let i = -rad; i <= rad; i++)
      for (let j = -rad; j <= rad; j++)
        for (const b of bcell.get((cx + i) * 10007 + cz + j) || []) {
          const P = B.ring(b),
            R = rng(b + 1),
            [mx, mz] = B.at(b);
          for (let q = 0, w = P.length - 2; q < P.length; w = q, q += 2) {
            const ax = P[w],
              az = P[w + 1],
              bx = P[q],
              bz = P[q + 1],
              L = Math.hypot(bx - ax, bz - az);
            if (L < 6) continue;
            let nx = (bz - az) / L,
              nz = -(bx - ax) / L;
            if (((ax + bx) / 2) * nx + ((az + bz) / 2) * nz < mx * nx + mz * nz) (nx = -nx), (nz = -nz);
            for (
              let n = (L / (dist[b] ? [2.2, 3.2, 2.4, 3.4, 2.4, 4, 3.6, 3.2, 3.8, 5][dist[b] - 1] : 7)) * (0.5 + R());
              n > 0;
              n--
            ) {
              const o = 0.9 + R() * 4;
              W.push(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0.9 + R() * 0.7, R(), R(), 0.15);
            }
          }
          const gw = B.paths[b];
          if (gw)
            for (let q = 2; q < gw.length; q += 2) {
              const L = Math.hypot(gw[q] - gw[q - 2], gw[q + 1] - gw[q - 1]);
              if (L > 3 && R() < 0.6) W.push(gw[q - 2], gw[q - 1], gw[q], gw[q + 1], 0.6 + R() * 0.5, R(), R(), 0.3);
            }
          if (park[b])
            for (let n = 0; n < (park[b] >= 2 ? 70 : 24); n++) {
              const u = ((R() * P.length) / 2) | 0,
                v = ((R() * P.length) / 2) | 0;
              W.push(P[u * 2], P[u * 2 + 1], P[v * 2], P[v * 2 + 1], 0.8, R(), R(), 0.28);
            }
        }
    const near = (r) => (x, z) => Math.abs(x - c.x) < r && Math.abs(z - c.z) < r,
      nr = near(ultra ? 1050 : 850);
    for (const l of [...lines, rideL, ...edgeL]) {
      const tram = lines.includes(l),
        R = rng(l.len | 0);
      for (let i = 1; i < l.c.length; i++) {
        const ax = l.p[i * 2 - 2],
          az = l.p[i * 2 - 1],
          bx = l.p[i * 2],
          bz = l.p[i * 2 + 1],
          L = l.c[i] - l.c[i - 1],
          n = Math.max(1, (L / 22) | 0);
        for (let k = 0; k < n; k++) {
          const r1 = R(),
            r2 = R(),
            r3 = R(),
            r4 = R();
          if (!nr((ax + bx) / 2, (az + bz) / 2) || L < 12) continue;
          const o = (tram ? 4.75 : 1) * (r1 < 0.5 ? 1 : -1) + (r2 - 0.5) * 0.8,
            nx = ((bz - az) / L) * o,
            nz = (-(bx - ax) / L) * o;
          K.push(ax + nx, az + nz, bx + nx, bz + nz, 4.2 + r3 * 2.4, r4, r2, 0.4);
        }
      }
    }
    for (const [x0, z0, x1, z1, k] of G.bridges) {
      if (!nr(x0, z0)) continue;
      const L = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(2, (L / 7) | 0),
        R = rng(x0 | 0),
        H = arch(L, k),
        nx = -(z1 - z0) / L,
        nz = (x1 - x0) / L;
      for (let i = 0; i < n; i++) {
        if (R() < 0.35) continue;
        const a = i / n,
          b = (i + 1) / n,
          o = (R() - 0.5) * (k === 3 ? 1.6 : 3.6);
        W.push(
          x0 + (x1 - x0) * a + nx * o,
          z0 + (z1 - z0) * a + nz * o,
          x0 + (x1 - x0) * b + nx * o,
          z0 + (z1 - z0) * b + nz * o,
          0.5 + R() * 0.4,
          R(),
          R(),
          0.38 + H * Math.sin((Math.PI * (a + b)) / 2),
        );
      }
    }
    if (uSnow.value > 0.5) {
      const R = rng(5);
      for (const p of G.canal)
        for (let i = 2; i < p.length; i += 2) {
          const ax = p[i - 2],
            az = p[i - 1],
            bx = p[i],
            bz = p[i + 1],
            L = Math.hypot(bx - ax, bz - az);
          if (!nr(ax, az) || L < 8) continue;
          for (let n = Math.ceil(L / 3.2); n > 0; n--) {
            const o = (R() - 0.5) * 26,
              nx = ((bz - az) / L) * o,
              nz = (-(bx - ax) / L) * o;
            W.push(ax + nx, az + nz, bx + nx, bz + nz, 2.5 + R() * 3, R(), R(), -3.15);
          }
        }
    }
    if (W.length) crowds.push(crowd(W, false));
    if (K.length) crowds.push(crowd(K, true));
    for (const m of crowds) scene.add(m);
    folk?.set(W, K, c);
  }
  const SPOT = {
    hills: [2400, 1500, 4200, -2500, 0, -3200],
    parliament: [-620, 260, -560, 0, 30, 10],
    canal: [980, 210, 2450, 700, 0, 1500],
    kettle: [6200, 900, -2200, 3500, 0, -4200],
    hull: [-150, 300, -900, -1100, 0, -350],
  };
  {
    const v = ([x, z], dx, dz, up, len) => {
      const y = hills.userData.height(x, z),
        X = x + dx,
        Z = z + dz;
      return [X, Math.max(hills.userData.height(X, Z) + 60, y + up), Z, x - dx * len, y, z - dz * len];
    };
    SPOT.lake = v(HL.spot.lake, 2100, 1500, 620, 0.25);
    SPOT.cottage = v(HL.spot.cottage, 620, 620, 210, 0.3);
  }
  function inR(rs, x, z) {
    return inR_(rs, x, z);
  }
  const inR_ = (rs, x, z) =>
    rs.some((r) => {
      let c = false;
      for (const P of r)
        for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2)
          if (P[i + 1] > z !== P[j + 1] > z && x < ((P[j] - P[i]) * (z - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i])
            c = !c;
      return c;
    });
  const rideL = lineOf(G.ride),
    edgeL = G.edge.map(lineOf);
  {
    const l = edgeL[0],
      a = at(l, l.len * 0.5, {}),
      b = at(l, l.len * 0.5 + 900, {}),
      h = Math.hypot(b.x - a.x, b.z - a.z),
      nx = (b.z - a.z) / h,
      nz = -(b.x - a.x) / h,
      inside = inR(G.limit, a.x + nx * 60, a.z + nz * 60) ? -1 : 1;
    {
      const a = at(rideL, 1300, {}),
        b = at(rideL, 1720, {});
      SPOT.canal = [a.x, 62, a.z, b.x, 0, b.z];
    }
    SPOT.edge = [
      a.x + nx * inside * 190,
      170,
      a.z + nz * inside * 190,
      b.x - nx * inside * 40,
      0,
      b.z - nz * inside * 40,
    ];
  }
  // sails on the river, airships overhead
  const sails = new THREE.InstancedMesh(
    new THREE.ConeGeometry(3.2, 13, 3, 1).scale(1, 1, 0.12),
    std(rgb('#fbf6ea')),
    150,
  );
  {
    const R = rng(9);
    let n = 0;
    for (let i = 0; i < 6000 && n < 150; i++) {
      const x = -9000 + R() * 16000,
        z = -5500 + R() * 9500;
      if (
        inR(G.water, x, z) &&
        inR(G.water, x + 60, z) &&
        inR(G.water, x - 60, z) &&
        inR(G.water, x, z + 60) &&
        inR(G.water, x, z - 60)
      ) {
        M4.makeRotationY(R() * 0.8);
        M4.setPosition(x, 4.4, z);
        sails.setMatrixAt(n++, M4);
      }
    }
    sails.count = n;
    sails.frustumCulled = false;
    scene.add(sails);
  }
  const ships = [0, 1, 2, 3].map((i) => {
    const g = new THREE.Group(),
      h = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 14).scale(15, 14, 52),
        std(mix(rgb('#f3ede0'), rgb('#c4161c'), step(positionGeometry.y.abs(), 1.6)), 0.4),
      ),
      c = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 20), std(rgb('#2b3a44'), 0.3));
    c.position.y = -15;
    h.castShadow = true;
    g.add(h, c);
    scene.add(g);
    return { g, i };
  });

  // ----- transit overlay
  // lines out of the city: a sketch, with times from rough rail distances at 250 km/h (fast) or 90 km/h (regional)
  const RAIL = [
    ['Montréal 45 min, Québec 1 h 50', [480, 20], [2700, 300], [7400, 1700], [13200, 3000], [40000, 9000]],
    ['Toronto 1 h 45', [480, 20], [-2900, 1500], [-5900, 7900], [-8900, 13300], [-22000, 32000]],
    ['Kingston 45 min', [480, 20], [1500, 4300], [3400, 7800], [2330, 11370], [1200, 13900], [-4000, 40000]],
    ['Arnprior 40 min, Pembroke 1 h 45', [480, 20], [-3300, 2600], [-7700, 6500], [-13600, 8800], [-40000, 6000]],
    [
      'Wakefield 25 min, the lakes 45 min',
      [480, 20],
      [-1150, -420],
      [-2500, -4200],
      [-6400, -7900],
      [-11500, -15500],
      [-17000, -23500],
      [-22000, -25200],
    ],
    ['Montebello 45 min', [480, 20], [2300, -2600], [3900, -5600], [10800, -7500], [40000, -14000]],
  ];
  const uW = uniform(30),
    over = new THREE.Group(),
    help = new THREE.Group();
  {
    const cols = ['#c4161c', '#0067a8', '#00856f', '#b85c00', '#6a2fa5', '#a3195b', '#3b7d23', '#8a5a2e'],
      mk = (p, c, k, w) => {
        const v = [],
          o = [],
          I = [],
          n = p.length / 2;
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1),
            b = Math.min(n - 1, i + 1);
          let dx = p[b * 2] - p[a * 2],
            dz = p[b * 2 + 1] - p[a * 2 + 1];
          const l = Math.hypot(dx, dz) || 1;
          for (const s of [1, -1]) {
            v.push(p[i * 2], 0, p[i * 2 + 1]);
            o.push((-dz / l) * s, (dx / l) * s);
          }
          if (i) {
            const q = i * 2;
            I.push(q - 2, q - 1, q, q - 1, q + 1, q);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute('off', new THREE.Float32BufferAttribute(o, 2));
        g.setIndex(I);
        const m = new THREE.MeshBasicNodeMaterial({
          side: 2,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          fog: false,
        });
        const f = attribute('off', 'vec2').mul(uW).mul(w);
        m.positionNode = positionGeometry.add(vec3(f.x, 14, f.y));
        m.colorNode = rgb(c);
        const q = new THREE.Mesh(g, m);
        q.renderOrder = 10 + k;
        q.frustumCulled = false;
        over.add(q);
      };
    G.trams.forEach((t, i) => mk(t.p, cols[i % 8], 0, 0.36));
    const mc = {
      M1: '#d7263d',
      M2: '#0077b6',
      M3: '#e07a00',
      O: '#6a3fa0',
      M4: '#12823b',
      M5: '#c2187a',
      M6: '#7a4a1e',
      M7: '#00a3a3',
      M8: '#d4a500',
      M9: '#3a4fc4',
      M10: '#ff6f61',
      M11: '#5b7f1c',
      M12: '#a0522d',
      M13: '#008f6b',
      M14: '#8b1e3f',
    };
    for (const [, ...p] of RAIL) {
      const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)))
        .getPoints(60)
        .flatMap((v) => [v.x, v.z]);
      mk(c, '#10222e', 1, 1.5);
      mk(c, '#ffffff', 1.4, 0.55);
    }
    $('#legend').innerHTML =
      G.metro
        .map(
          (m) =>
            `<li><b style="background:${mc[m.id]}">${m.id === 'O' ? 'Ring' : m.id.slice(1)}</b>${m.id === 'O' ? 'Around the city' : m.s[0] + ' to ' + m.s.at(-1)}</li>`,
        )
        .join('') +
      `<li><b style="background:#10222e">Rail</b>To other cities, from Union</li><li><b style="background:#00856f">Tram</b>${S.lines} lines on ${S.track} km of street</li>`;
    for (const m of G.metro) {
      const c = new THREE.CatmullRomCurve3(
        m.p.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        m.id === 'O',
        'centripetal',
      )
        .getPoints(m.p.length * 10)
        .flatMap((v) => [v.x, v.z]);
      mk(c, '#ffffff', 1, 1.75);
      mk(c, mc[m.id], 2, 1.15);
    }
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2),
      new THREE.MeshBasicNodeMaterial({
        color: '#f4f1e8',
        transparent: true,
        opacity: 0.4,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
    );
    veil.position.y = 12;
    veil.renderOrder = 5;
    veil.name = 'veil';
    veil.visible = false;
    over.add(veil);
    const dots = (pts, c, k, r, nm) => {
      const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
        m = new THREE.MeshBasicNodeMaterial({
          color: c,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          fog: false,
        });
      m.positionNode = positionGeometry.mul(vec3(uW.mul(r), 1, uW.mul(r))).add(attribute('aP', 'vec3'));
      const ig = new THREE.InstancedBufferGeometry();
      ig.index = g.index;
      ig.setAttribute('position', g.attributes.position);
      ig.setAttribute(
        'aP',
        new THREE.InstancedBufferAttribute(new Float32Array(pts.flatMap((p) => [p[0], 15, p[1]])), 3),
      );
      ig.instanceCount = pts.length;
      const q = new THREE.Mesh(ig, m);
      q.renderOrder = 14 + k;
      q.frustumCulled = false;
      if (nm) q.name = nm;
      return q;
    };
    const hp = G.hubs.map((h) => [h[1], h[2]]);
    over.add(dots(hp, '#10222e', 0, 2.3), dots(hp, '#ffffff', 1, 1.5));
    help.add(dots(G.stations, '#ffffff', 2, 2.9), dots(G.stations, '#e2461d', 3, 2.2));
    help.visible = false;
    scene.add(help);
    over.visible = false;
    scene.add(over);
  }
  const sel = new THREE.Group();
  scene.add(sel);

  // ----- labels
  const LAB = [
    ['Parliament', 0, -40, 110, 3],
    ['Hull', -1150, -420, 40, 3],
    ['Centretown', 250, 1150, 45, 2],
    ...G.districts.map((d) => [d[0], d[1], d[2], 42, 2]),
    ['Britannia', -7700, 6500, 40, 2],
    ['Alta Vista', 2900, 4300, 40, 2],
    ['South Keys', 3400, 7800, 40, 3],
    ['Baseline', -4850, 8600, 40, 3],
    ['Beacon Hill', 8100, -3000, 40, 3],
    ['Wateridge', 4400, -3350, 40, 2],
    ['Gatineau', 3350, -5850, 40, 3],
    ['Mont-Bleu', -3600, -3450, 40, 2],
    ['Dow’s Lake', -350, 3250, 20, 1],
    ['Experimental Farm', -1100, 4500, 20, 2],
    ['Gatineau Park', -8500, -5500, 60, 3, 'g'],
    ['Gatineau Park', -27000, -16500, 400, 3, 'g'],
    ...HL.lab.map((l) => [
      l[0]
        .replace('Lac Mousseau', 'Harrington Lake')
        .replace('Lac Meech', 'Meech Lake')
        .replace('Lac Philippe', 'Philippe Lake'),
      l[1],
      l[2],
      hills.userData.height(l[1], l[2]) + 40,
      2,
      'w',
    ]),
    ['Greenbelt farms', -7400, 11600, 20, 3, 'g'],
    ['Greenbelt farms', 9600, 6600, 20, 3, 'g'],
    ['Ottawa River', -5600, 1600, 5, 3, 'w'],
    ['Château Laurier', 330, -95, 62, 0],
    ['Union Station', 480, 20, 40, 0],
    ['National Gallery', 60, -520, 35, 0],
    ['Museum of History', -800, -560, 40, 0],
    ['Rideau Canal', 1150, 1750, 10, 1, 'w'],
    ...RAIL.map((l) => {
      const k = l[0].startsWith('Wake') ? 4 : l[0].startsWith('King') ? 5 : 4;
      return [l[0], l[k][0], l[k][1], 14, 6, 't'];
    }),
    ['Ottawa airport', 2330, 11300, 30, 2, 'g'],
    ...G.hubs.map((h) => [
      h[0],
      h[1],
      h[2] - 260,
      14,
      h[0] === 'Union Station'
        ? 5
        : G.metro.filter((m) => m.s.includes(h[0])).length > 1
          ? 4.5
          : G.metro.some((m) => m.s[0] === h[0] || m.s.at(-1) === h[0])
            ? 4.2
            : 4,
      't',
    ]),
  ];
  const box = $('#labels'),
    els = LAB.map((l) => {
      const e = document.createElement('span');
      e.textContent = l[0];
      if (l[5]) e.className = l[5];
      box.append(e);
      return e;
    }),
    v3 = new THREE.Vector3();
  let labelsOn = true;
  function label() {
    const used = [],
      h = cam.position.y;
    const ord = LAB.map((l, i) => i).sort((a, b) => LAB[b][4] - LAB[a][4]);
    for (const i of ord) {
      const l = LAB[i],
        e = els[i];
      v3.set(l[1], l[3], l[2]);
      const d = v3.distanceTo(cam.position);
      v3.project(cam);
      const tm = mode === 'transit',
        lim = (l[5] === 't') !== tm ? 0 : tm ? 1e6 : [2200, 5200, 14000, 90000][l[4]],
        x = ((v3.x + 1) / 2) * innerWidth,
        y = ((1 - v3.y) / 2) * innerHeight,
        w = l[0].length * 8 + 14;
      let ok =
        labelsOn &&
        mode !== 'ride' &&
        mode !== 'play' &&
        v3.z < 1 &&
        d < lim &&
        x > w / 2 &&
        x < innerWidth - w / 2 &&
        y > 80 &&
        y < innerHeight - 90;
      if (ok && used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 24)) ok = false;
      if (ok) {
        used.push([x, y, w]);
        e.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
      }
      e.style.opacity = ok ? 1 : 0;
    }
  }

  // ----- camera and modes
  const ctl = new MapControls(cam, renderer.domElement);
  Object.assign(ctl, {
    enableDamping: true,
    dampingFactor: 0.08,
    maxPolarAngle: 1.47,
    minDistance: 50,
    maxDistance: 42000,
    zoomToCursor: true,
    screenSpacePanning: false,
  });
  let mode = 'map',
    isTop = true,
    fly = null,
    rideK = 'canal',
    rideD = 0,
    speed = 7,
    look = 0,
    lookY = 0,
    tourT = 0;
  const back = new THREE.Vector3(),
    tgt = new THREE.Vector3();
  {
    const w = lineOf(G.streams.reduce((a, b) => (b.length > a.length ? b : a))),
      a = at(w, w.len * 0.45, {}),
      b = at(w, w.len * 0.45 + 520, {});
    SPOT.wild = [a.x, 105, a.z, b.x, 0, b.z];
    const bs =
        G.bridges
          .filter((b) => b[4] === 1)
          .sort((p, q) => Math.hypot(p[0] - 1500, p[1] - 1500) - Math.hypot(q[0] - 1500, q[1] - 1500))[0] ||
        G.bridges[0],
      L = Math.hypot(bs[2] - bs[0], bs[3] - bs[1]),
      ux = (bs[2] - bs[0]) / L,
      uz = (bs[3] - bs[1]) / L,
      mx = (bs[0] + bs[2]) / 2,
      mz = (bs[1] + bs[3]) / 2;
    SPOT.bridge = [mx - uz * 170 - ux * 60, 58, mz + ux * 170 - uz * 60, mx + uz * 120, 0, mz - ux * 120];
  }
  {
    let k = 0;
    const d = (i) => Math.hypot(...B.at(i).map((v, j) => v - [700, 1500][j]));
    for (let i = 0; i < nB; i++) if (park[i] === 2 && (park[k] !== 2 || d(i) < d(k))) k = i;
    const [x, z] = B.at(k);
    SPOT.square = [x - 60, 48, z - 75, x, 0, z];
  }
  const mapH = () => {
    const t = Math.tan((cam.fov * Math.PI) / 360),
      w = innerWidth,
      h = innerHeight;
    return Math.max(22800 / 2 / t, 23500 / 2 / t / (w / h));
  };
  const POSE = {
    map: () => [new THREE.Vector3(-300, mapH(), 3101), new THREE.Vector3(-300, 0, 3100)],
    city: () =>
      innerWidth < innerHeight
        ? [new THREE.Vector3(-1500, 1150, -2300), new THREE.Vector3(150, 0, 350)]
        : [new THREE.Vector3(-1500, 620, -1500), new THREE.Vector3(120, 20, 160)],
  };
  function go(p, t, s = 3) {
    if (calm) s = 0;
    fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p, t, a: performance.now(), s: s * 1000 };
  }
  const ABOUT = [
    'Food stalls, tailors, bookshops and cafés in lanes made for wandering. Best for a slow afternoon.',
    'Students: cheap rooms over cafés, book stalls on the squares, late libraries.',
    'Bars, music and dancing by the river. Lots of offices and few bedrooms, so it can be loud until late.',
    'Teens: courts, skate ramps and climbing on every square, free, with somewhere to sit and no need to buy anything.',
    'Restaurants with tables in the street, from noodles to espresso.',
    'Families: playgrounds in sight of the kitchen, daycares and schools a short walk away.',
    'Workshops and studios at street level, murals above.',
    'A village high street of small shops, close to the river beach.',
    'French theatre, music and corner groceries, with murals on the end walls.',
    'Quiet streets for older people: a bench every few metres, clinics and shops without a hill or a step.',
  ];
  G.districts.forEach((d, i) => {
    let k = -1,
      bd = 1e9;
    for (let b = 0; b < nB; b++)
      if (dist[b] === i + 1 && park[b] === 2) {
        const [x, z] = B.at(b),
          e = Math.hypot(x - d[1], z - d[2]);
        if (e < bd) (bd = e), (k = b);
      }
    const [x, z] = k < 0 ? [d[1], d[2]] : B.at(k);
    SPOT['d' + i] = [x - 62, 52, z - 78, x + 8, 4, z + 10];
    const o = document.createElement('option');
    o.value = 'd' + i;
    o.textContent = d[0];
    $('#districts').append(o);
  });
  if (airport.userData.at) {
    const [x, z] = airport.userData.at;
    SPOT.airport = [x - 500, 330, z - 760, x, 0, z + 60];
  }
  {
    const v = G.arcades.reduce((a, b) => (b[3] > a[3] && Math.hypot(b[0] - 1500, b[1] - 1500) < 5000 ? b : a)),
      s = Math.sin(v[2]),
      c = Math.cos(v[2]),
      l = v[3] / 2 + 26;
    SPOT.arcade = [v[0] - s * l + c * 3, 14, v[1] - c * l - s * 3, v[0], 3, v[1]];
    const b = G.venues.filter((q) => q[1] === 1).sort((p, q) => Math.hypot(p[2], p[3]) - Math.hypot(q[2], q[3]))[0];
    if (b) SPOT.baths = [b[2] - 45, 38, b[3] - 60, b[2], 4, b[3]];
  }
  function setMode(m) {
    if (m === 'play' && mode !== 'play') startPlay();
    mode = m;
    isTop = m === 'map' || m === 'transit';
    document.body.dataset.mode = m;
    $$('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === m));
    ctl.enabled = isTop || m === 'city';
    ctl.enableRotate = !isTop;
    $('#legend').hidden = m !== 'transit';
    $('#hud').hidden = $('#say').hidden = $('#keys').hidden = m !== 'play';
    if (m !== 'play') beam.visible = false;
    $('#ride').hidden = m !== 'ride';
    $('#card').hidden = true;
    sel.clear();
    setOver(m === 'transit');
    over.getObjectByName('veil').visible = m === 'transit';
    if (isTop || m === 'city') {
      cam.fov = 34;
      go(...POSE[isTop ? 'map' : m](), 3.2);
    } else {
      fly = null;
      cam.fov = m === 'ride' ? 62 : m === 'play' ? 58 : 42;
    }
    cam.updateProjectionMatrix();
    look = lookY = 0;
  }
  function setOver(v) {
    over.visible = v;
    $('#lines').setAttribute('aria-pressed', v);
  }
  const cyclist = new THREE.Group(),
    me = folk?.person(41.7),
    myPaint = new THREE.Color('#c4161c');
  let pedal = 0;
  const tourline =
    lines.reduce((a, l, i) => {
      const near = G.trams[i].a === 'Union Station' || G.trams[i].b === 'Union Station';
      return near && (!a || l.len > a.len) ? l : a;
    }, null) || lines[0];
  const routes = { canal: rideL, edge: edgeL[0], tram: tourline, ambulance: tourline };
  const head = new THREE.Vector2(0, 1);
  function ride(dt) {
    pedal += (speed * dt) / 0.75;
    const l = routes[rideK];
    rideD = (rideD + speed * dt) % (l.len - 30);
    at(l, rideD, o1);
    at(l, Math.min(l.len - 1, rideD + 14), o2);
    const hx = o2.x - o1.x,
      hz = o2.z - o1.z,
      L = Math.hypot(hx, hz) || 1,
      k = Math.min(1, dt * 2.4);
    head.x += (hx / L - head.x) * k;
    head.y += (hz / L - head.y) * k;
    head.normalize();
    const amb = rideK === 'ambulance',
      tram = rideK === 'tram',
      off = amb ? 0 : tram ? 1.8 : 1,
      px = o1.x - o1.dz * off,
      pz = o1.z + o1.dx * off,
      a = Math.atan2(head.x, head.y) + look,
      dx = Math.sin(a),
      dz = Math.cos(a),
      b = amb ? 15 : tram ? 0 : 4.7,
      y = (amb ? 5.6 : tram ? 3.4 : 2.3) + 0.4;
    cyclist.position.set(px, 0.42, pz);
    cyclist.rotation.y = Math.atan2(head.x, head.y) + Math.PI;
    cam.position.set(px - dx * b, y, pz - dz * b);
    cam.lookAt(px + dx * 30, y + 0.6 + lookY * 30, pz + dz * 30);
  }
  // ----- play: walk or cycle anywhere, hop on trams, run bakery deliveries
  const pl = {
      x: 480,
      z: 330,
      yaw: 0,
      v: 0,
      bike: true,
      lean: 0,
      tram: null,
      y: 0.2,
      at: null,
      lots: [],
      job: null,
      done: 0,
      streak: 0,
      stick: null,
    },
    keys = new Set(),
    msg = (t) => {
      const e = $('#say');
      e.textContent = t;
      e.classList.add('on');
      clearTimeout(msg.t);
      msg.t = setTimeout(() => e.classList.remove('on'), 3200);
    };
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 90, 20, 1, true).translate(0, 45, 0),
    new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2, fog: false }),
  );
  beam.material.colorNode = vec3(1, 0.62, 0.12).mul(2);
  beam.material.opacityNode = float(1).sub(positionGeometry.y.div(90)).pow(2).mul(0.55);
  beam.visible = false;
  scene.add(beam);
  const inWall = (x, z, m) => {
    for (const l of pl.lots) {
      const dx = x - l[0],
        dz = z - l[1];
      if (Math.abs(dx * l[3] + dz * l[2]) < l[4] + m && Math.abs(dz * l[3] - dx * l[2]) < l[5] + m) return true;
    }
    return false;
  };
  const deck = (x, z) => {
    for (const [x0, z0, x1, z1, k] of G.bridges) {
      const dx = x1 - x0,
        dz = z1 - z0,
        L2 = dx * dx + dz * dz,
        t = ((x - x0) * dx + (z - z0) * dz) / L2;
      if (
        t > -0.02 &&
        t < 1.02 &&
        Math.abs((x - x0) * dz - (z - z0) * dx) / Math.sqrt(L2) < (k === 3 ? 2 : k === 2 ? 4.4 : 3.2)
      )
        return 0.37 + arch(Math.sqrt(L2), k) * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
    }
    return 0;
  };
  const onTrack = (x, z) =>
    lines.some((l) => {
      for (let i = 1; i < l.c.length; i++) {
        const ax = l.p[i * 2 - 2],
          az = l.p[i * 2 - 1],
          dx = l.p[i * 2] - ax,
          dz = l.p[i * 2 + 1] - az,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 6) return true;
      }
      return false;
    });
  const wet = (x, z) => inR(G.water, x, z) && !deck(x, z) && !onTrack(x, z) && uSnow.value < 0.5;
  const near = (x, z) =>
      LAB.filter((l) => !l[5] && l[4] > 0).reduce((a, l) =>
        Math.hypot(l[1] - x, l[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? l : a,
      )[0],
    GOODS = [
      'Warm bread',
      'A birthday cake',
      'Library books',
      'Fresh tulips',
      'A repaired violin',
      'Soup for a neighbour',
      'Skates, just sharpened',
      'A box of tomatoes',
    ];
  function newJob() {
    for (let i = 0; i < 400; i++) {
      const b = (Math.random() * nB) | 0,
        p = B.ring(b),
        x = p[0],
        z = p[1],
        d = Math.hypot(x - pl.x, z - pl.z);
      if (d < 260 + pl.done * 40 || d > 620 + pl.done * 60 || inR(G.water, (x + pl.x) / 2, (z + pl.z) / 2)) continue;
      pl.job = { x, z, left: d / 4.6 + 22, what: GOODS[(Math.random() * GOODS.length) | 0], to: near(x, z) };
      beam.position.set(x, 0, z);
      beam.visible = true;
      msg(`${pl.job.what}, to ${pl.job.to}. Follow the light.`);
      return;
    }
  }
  function startPlay() {
    const s = ctl.target;
    if (mode === 'city' && cam.position.y < 900) {
      pl.x = s.x;
      pl.z = s.z;
    }
    pl.lots = lotsNear(D, bld, pl.x, pl.z, 420);
    pl.at = [pl.x, pl.z];
    for (let r = 0; r < 400; r += 3) {
      const a = r * 2.4,
        x = pl.x + Math.cos(a) * r,
        z = pl.z + Math.sin(a) * r;
      if (!inWall(x, z, 2) && !wet(x, z)) {
        pl.x = x;
        pl.z = z;
        break;
      }
    }
    pl.v = 0;
    pl.tram = null;
    look = lookY = 0;
    newJob();
  }
  function hop() {
    if (pl.tram) {
      const p = tramPos(pl.tram, T, 1.5, {});
      pl.x = p.x - p.dz * p.dir * 3.4;
      pl.z = p.z + p.dx * p.dir * 3.4;
      pl.tram = null;
      return msg('Off the tram.');
    }
    let best = null,
      bd = 11;
    for (const f of fleet)
      for (let k = 0; k < MOD; k++) {
        const p = tramPos(f, T, k, {}),
          d = Math.hypot(p.x - pl.x, p.z - pl.z);
        if (d < bd) (bd = d), (best = f);
      }
    if (best) {
      pl.tram = best;
      pl.v = 0;
      return msg('On the tram. Press E to get off.');
    }
    pl.bike = !pl.bike;
    pl.v = Math.min(pl.v, 2);
    msg(pl.bike ? 'Cycling.' : 'On foot.');
  }
  function play(dt) {
    const k = (c) => keys.has(c),
      st = pl.stick,
      fwd = (k('w') || k('arrowup') ? 1 : 0) - (k('s') || k('arrowdown') ? 1 : 0) + (st ? -st[1] : 0),
      turn = (k('a') || k('arrowleft') ? 1 : 0) - (k('d') || k('arrowright') ? 1 : 0) - (st ? st[0] : 0),
      fast = k('shift') || (st && st[1] < -0.95);
    if (Math.hypot(pl.x - pl.at[0], pl.z - pl.at[1]) > 200) {
      pl.lots = lotsNear(D, bld, pl.x, pl.z, 420);
      pl.at = [pl.x, pl.z];
    }
    if (pl.tram) {
      const p = tramPos(pl.tram, T, 1.5, o1);
      pl.x = p.x;
      pl.z = p.z;
      const a = Math.atan2(p.dx * p.dir, p.dz * p.dir),
        da = Math.atan2(Math.sin(a - pl.yaw), Math.cos(a - pl.yaw));
      pl.yaw += da * Math.min(1, dt * 2);
      pl.y = 3.9;
    } else {
      const top = pl.bike ? (fast ? 12 : 7.5) : fast ? 5 : 1.9,
        want = fwd > 0 ? top * Math.min(1, fwd) : fwd < 0 ? -1.4 : 0;
      pl.v += (want - pl.v) * Math.min(1, dt * (pl.bike ? (fwd ? 1.3 : 0.8) : 6));
      const w = pl.bike
        ? (turn * 1.9 * Math.min(1, 0.25 + Math.abs(pl.v) / 3)) / (1 + Math.max(0, pl.v - 6) * 0.1)
        : turn * 2.6;
      pl.yaw += w * dt;
      pl.lean += ((pl.bike ? -w * pl.v * 0.045 : 0) - pl.lean) * Math.min(1, dt * 6);
      const s = pl.v * dt,
        nx = pl.x + Math.sin(pl.yaw) * s,
        nz = pl.z + Math.cos(pl.yaw) * s,
        ok = (x, z) => !inWall(x, z, 0.45) && !wet(x, z);
      if (ok(nx, nz)) {
        pl.x = nx;
        pl.z = nz;
      } else if (ok(nx, pl.z)) {
        pl.x = nx;
        pl.v *= 0.96;
      } else if (ok(pl.x, nz)) {
        pl.z = nz;
        pl.v *= 0.96;
      } else pl.v *= -0.15;
      const g = deck(pl.x, pl.z) || 0.3;
      pl.y += (g - pl.y) * Math.min(1, dt * 14);
      pedal += (pl.v * dt) / 0.75;
    }
    if (!drag && Math.abs(pl.v) > 1) {
      look *= 1 - Math.min(1, dt * 0.9);
      lookY *= 1 - Math.min(1, dt * 0.9);
    }
    const J = pl.job;
    let hud = '';
    if (J) {
      const d = Math.hypot(J.x - pl.x, J.z - pl.z),
        a = Math.atan2(J.x - pl.x, J.z - pl.z) - pl.yaw - look;
      J.left -= dt;
      $('#arrow').style.transform = `rotate(${-a}rad)`;
      hud = `${J.what} to ${J.to} · ${Math.round(d / 10) * 10} m · ${Math.max(0, Math.ceil(J.left))} s · ${pl.done} delivered`;
      if (d < 9 && !pl.tram) {
        pl.done++;
        msg(J.left > 0 ? 'Delivered on time.' : 'Delivered, a little late.');
        pl.job = null;
        setTimeout(() => mode === 'play' && newJob(), 1800);
        beam.visible = false;
      }
    }
    $('#job').textContent = hud;
    $('#hud').hidden = !hud;
    const a = pl.yaw + look,
      dx = Math.sin(a),
      dz = Math.cos(a);
    let b = pl.tram ? 15 : pl.bike ? 4.9 : 3.7;
    const y = pl.y + (pl.tram ? 4 : pl.bike ? 2.35 : 2);
    if (!pl.tram) while (b > 1.2 && inWall(pl.x - dx * b, pl.z - dz * b, 0.35)) b -= 0.25;
    cam.position.set(pl.x - dx * b, y - lookY * b * 0.6, pl.z - dz * b);
    if (cam.position.y < 0.8) cam.position.y = 0.8;
    cam.lookAt(pl.x + dx * 9, pl.y + 1.35 + lookY * 9, pl.z + dz * 9);
  }
  const extra = (n) => {
    if (!me) return n;
    if (mode === 'ride' && (rideK === 'canal' || rideK === 'edge')) {
      folk.ride(me, cyclist.position.x, 0.42, cyclist.position.z, Math.atan2(head.x, head.y), 0, pedal, myPaint, n++);
      folk.crowd.add(me, 0);
    }
    if (mode === 'play' && !pl.tram) {
      if (pl.bike) folk.ride(me, pl.x, pl.y, pl.z, pl.yaw, pl.lean, pedal, myPaint, n++);
      else me.update(DT, pl.x, pl.z, pl.yaw, () => pl.y);
      folk.crowd.add(me, 0);
    }
    return n;
  };
  let DT = 0.016;
  const TP = [
      [-2600, 900, -2900],
      [-900, 330, -900],
      [350, 190, -650],
      [1050, 160, 700],
      [1250, 150, 2300],
      [-300, 260, 4200],
      [-3000, 420, 7300],
      [-4900, 520, 11600],
      [900, 620, 10800],
      [4400, 480, 7300],
      [6200, 700, 1500],
      [6000, 750, -2600],
      [1500, 1000, -4900],
    ].map((p) => new THREE.Vector3(...p)),
    TL = [
      [0, 0, 200],
      [0, 40, 60],
      [300, 20, 300],
      [1100, 0, 1700],
      [600, 0, 3200],
      [-1300, 0, 5200],
      [-4800, 60, 8800],
      [-3800, 0, 9000],
      [2900, 60, 8000],
      [3700, 40, 5000],
      [4100, 0, -1500],
      [3600, 0, -4600],
      [-1800, 0, -1500],
    ].map((p) => new THREE.Vector3(...p));
  const cp = new THREE.CatmullRomCurve3(TP, true),
    cl = new THREE.CatmullRomCurve3(TL, true);
  let drag = null;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', (e) => {
    drag = [e.clientX, e.clientY, 0];
    if (fly) {
      ctl.target.copy(tgt);
      fly = null;
    }
    if (intro) {
      clearTimeout(intro);
      intro = 0;
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    drag[2] += Math.abs(dx) + Math.abs(dy);
    drag[0] = e.clientX;
    drag[1] = e.clientY;
    if (mode === 'play' && e.pointerType === 'touch') {
      const s = (drag.s ??= [e.clientX - dx, e.clientY - dy]);
      pl.stick = [
        Math.max(-1, Math.min(1, (e.clientX - s[0]) / 60)),
        Math.max(-1, Math.min(1, (e.clientY - s[1]) / 60)),
      ];
    } else if (mode === 'ride' || mode === 'play') {
      look -= dx * 0.005;
      lookY = Math.max(-0.5, Math.min(0.9, lookY + dy * 0.003));
    }
  });
  cv.addEventListener('pointerup', (e) => {
    if (drag && drag[2] < 6 && (mode === 'city' || isTop)) pick(e);
    drag = null;
    pl.stick = null;
  });
  cv.addEventListener(
    'wheel',
    () => {
      if (fly) {
        ctl.target.copy(tgt);
        fly = null;
      }
      if (intro) {
        clearTimeout(intro);
        intro = 0;
      }
    },
    { passive: true },
  );
  const rc = new THREE.Raycaster();
  function pick(e) {
    rc.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam);
    const p = rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    sel.clear();
    $('#card').hidden = true;
    if (!p) return;
    const cx = Math.floor(p.x / 250),
      cz = Math.floor(p.z / 250);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (const b of bcell.get((cx + i) * 10007 + cz + j) || []) if (inR([[B.ring(b)]], p.x, p.z)) return card(b);
  }
  function card(b) {
    const [h, dp, dm, dt, er] = I16.subarray(b * 5, b * 5 + 5),
      mins = (d) => Math.max(1, Math.round(d / 75));
    $('#card h2').textContent =
      park[b] === 3
        ? (B.venue.get(b) || ['Public hall'])[0]
        : park[b] === 2
          ? 'Market square'
          : park[b]
            ? 'Neighbourhood park'
            : h
              ? B.gate(b)
                ? 'Homes around a public garden'
                : 'Homes'
              : 'Civic block';
    $('#card dl').innerHTML = [
      ...(park[b]
        ? [['Made from', 'one city block']]
        : [
            ['Homes', nf(h)],
            ['Residents', 'about ' + nf(Math.round((h * 2.15) / 10) * 10)],
            ['Nearest park', mins(dp) + ' min walk'],
          ]),
      ['Nearest tram', mins(dt) + ' min walk'],
      ['Metro or Ring', dm > 3000 ? nf(Math.round(dm / 100) / 10) + ' km' : mins(dm) + ' min walk'],
      ['Ambulance', er > 900 ? 'over 6 min' : 'about ' + Math.max(1, Math.round(er / 60)) + ' min'],
    ]
      .map((r) => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`)
      .join('');
    if (dist[b])
      $('#card dl').insertAdjacentHTML('afterbegin', `<dt>District</dt><dd>${G.districts[dist[b] - 1][0]}</dd>`);
    $('#card').hidden = false;
    const r = B.ring(b),
      q = ribbons(
        [[...r, r[0], r[1]]],
        2.2,
        1.2,
        new THREE.MeshBasicNodeMaterial({ color: '#e3006d', depthTest: false, fog: false }),
      );
    q.renderOrder = 20;
    sel.add(q);
  }

  // ----- controls
  let time = 'golden',
    season = 'summer',
    sT = [0, 0, 0];
  const press = (k, v) => $$(`[data-${k}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === v));
  const setTime = (t) => {
      time = t;
      press('t', t);
      light.transitionTo(t, calm ? 0 : 2.5);
      post.transitionTo(t, calm ? 0 : 2.5);
      postU?.transitionTo(t, calm ? 0 : 2.5);
    },
    setSeason = (s) => {
      season = s;
      press('s', s);
      sT = [s === 'winter' ? 1 : 0, s === 'autumn' ? 1 : 0, s === 'spring' ? 1 : 0];
      sails.visible = s !== 'winter';
      setTimeout(() => {
        cAt.x = 1e9;
      }, 1200);
    };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (intro) {
      clearTimeout(intro);
      intro = 0;
    }
    const d = b.dataset;
    if (d.m) {
      if (d.m === 'tour') tourT = 0;
      setMode(d.m);
      b.blur();
    }
    if (b.id === 'hop') hop();
    if (d.t) setTime(d.t);
    if (d.s) setSeason(d.s);
    if (d.r) {
      rideK = d.r;
      rideD = d.r === 'edge' ? 600 : 100;
      press('r', d.r);
      head.set(0, 0);
      speed = d.r === 'tram' ? 10 : d.r === 'ambulance' ? 14 : 7;
      setMode('ride');
    }
    if (d.v) speed = Math.max(0, Math.min(25, speed + +d.v));
    if (b.id === 'lines') setOver(!over.visible);
    if (b.id === 'help') {
      help.visible = !help.visible;
      b.setAttribute('aria-pressed', help.visible);
    }
    if (b.id === 'ultra') setUltra(!ultra);
    if (b.id === 'names') {
      labelsOn = !labelsOn;
      b.setAttribute('aria-pressed', labelsOn);
    }
    if (b.id === 'about') $('#info').showModal();
    if (b.id === 'done') $('#info').close();
    if (b.id === 'cx') {
      $('#card').hidden = true;
      sel.clear();
    }
  });
  $('#go').onchange = (e) => {
    const v = e.target.value,
      s = SPOT[v];
    if (!s) return;
    setMode('city');
    go(new THREE.Vector3(...s.slice(0, 3)), new THREE.Vector3(...s.slice(3)), 3.5);
    e.target.value = '';
    if (/^d\d/.test(v)) {
      $('#card h2').textContent = G.districts[v.slice(1)][0];
      $('#card dl').innerHTML = '';
      const p = document.createElement('p');
      p.textContent = ABOUT[v.slice(1)];
      $('#card dl').append(p);
      $('#card').hidden = false;
    }
  };
  addEventListener('keydown', (e) => {
    if (mode !== 'play' || e.metaKey || e.ctrlKey || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '].includes(k)) {
      keys.add(k);
      e.preventDefault();
    }
    if (k === 'e' && !e.repeat) hop();
    if (k === 'n' && !e.repeat) newJob();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  addEventListener('keydown', (e) => {
    if (mode !== 'ride' || /SELECT|INPUT/.test(e.target.tagName)) return;
    const k = { ArrowUp: 1.5, w: 1.5, ArrowDown: -1.5, s: -1.5 }[e.key];
    if (k) {
      speed = Math.max(0, Math.min(25, speed + k));
      e.preventDefault();
    }
    if (e.key === 'ArrowLeft' || e.key === 'a') look += 0.12;
    if (e.key === 'ArrowRight' || e.key === 'd') look -= 0.12;
  });
  addEventListener('resize', () => {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  for (const e of $$('[data-stat]'))
    e.textContent =
      {
        pop: (S.pop / 1e6).toFixed(0) + ' million',
        density: nf(Math.round(S.pop / S.land / 500) * 500),
        trees: (S.trees / 1e6).toFixed(1) + ' million',
        lots: nf(S.lots),
      }[e.dataset.stat] ?? S[e.dataset.stat];

  await say('Switching on the lights', 95);
  const sp = pass(scene, cam),
    post = createPostProcessing(renderer, sp.getTextureNode(), vec4(0), float(1));
  let pipe = new THREE.RenderPipeline(renderer, post.outputNode),
    pipeU = null,
    postU = null,
    aoP = null;
  function setUltra(v) {
    ultra = v;
    $('#ultra').setAttribute('aria-pressed', v);
    q = v ? 1.35 : phone ? 0.7 : 1;
    dpr = Math.min(devicePixelRatio, v ? 1.6 : phone ? 1.5 : 1.5);
    renderer.setPixelRatio(dpr);
    cAt.x = 1e9;
    slow = 0;
    if (v && !pipeU) {
      const sd = sp.getTextureNode('depth');
      aoP = ao(sd, null, cam);
      aoP.resolutionScale = 0.5;
      const occ = denoise(aoP.getTextureNode(), sd, null, cam);
      postU = createPostProcessing(renderer, sp.getTextureNode(), vec4(0), occ.r);
      postU.applyPreset(time);
      pipeU = new THREE.RenderPipeline(renderer, postU.outputNode);
    }
  }
  light.applyPreset('golden', true);
  post.applyPreset('golden');
  press('t', 'golden');
  press('s', 'summer');
  let intro = 0;
  setMode('map');
  fly = null;
  {
    const [p, t] = POSE.map();
    cam.position.copy(p);
    ctl.target.copy(t);
    ctl.update();
  }
  let last = performance.now(),
    T = 0,
    frames = 0,
    shadows = true;
  if (!phone && renderer.backend.isWebGPUBackend && location.hash !== '#standard') setUltra(true);
  const far = new THREE.Vector3();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000),
      low = mode === 'ride' || mode === 'play';
    DT = dt;
    last = now;
    T += dt;
    frames++;
    if (fly) {
      const u = fly.s ? Math.min(1, (now - fly.a) / fly.s) : 1,
        e = u * u * u * (u * (u * 6 - 15) + 10);
      const r0 = fly.p0.clone().sub(fly.t0),
        r1 = fly.p.clone().sub(fly.t),
        L = Math.exp(Math.log(r0.length()) * (1 - e) + Math.log(r1.length()) * e);
      tgt.lerpVectors(fly.t0, fly.t, e);
      r0.normalize().lerp(r1.normalize(), e).normalize();
      cam.position.copy(tgt).addScaledVector(r0, L);
      cam.lookAt(tgt);
      ctl.target.copy(tgt);
      if (u >= 1) fly = null;
    } else if (mode === 'ride') ride(dt);
    else if (mode === 'play') play(dt);
    else if (mode === 'tour') {
      tourT = (tourT + dt / 110) % 1;
      cp.getPointAt(tourT, cam.position);
      cl.getPoint(cp.getUtoTmapping(tourT), tgt);
      cam.lookAt(tgt);
    } else {
      ctl.update(dt);
      ctl.target.y = Math.max(0, Math.min(200, ctl.target.y));
      const fl = Math.max(12, hills.userData.height(cam.position.x, cam.position.z) + 8);
      if (cam.position.y < fl) cam.position.y = fl;
    }
    uSnow.value += (sT[0] - uSnow.value) * Math.min(1, dt * 2);
    uFall.value += (sT[1] - uFall.value) * Math.min(1, dt * 2);
    uSpring.value += (sT[2] - uSpring.value) * Math.min(1, dt * 2);
    {
      const n = low ? 0.25 : Math.max(1.5, Math.min(12000, cam.position.y * (cam.position.y > 5000 ? 0.4 : 0.12)));
      if (Math.abs(n - cam.near) > n * 0.04) {
        cam.near = n;
        cam.updateProjectionMatrix();
      }
    }
    const h = cam.position.y,
      D0 = low ? 45 : cam.position.distanceTo(fly || mode === 'tour' ? tgt : ctl.target);
    light.shadowFar = Math.min(16000, Math.max(low ? 420 : 900, D0 * 2.2 + 300));
    light.sunLight.shadow.normalBias = Math.min(4, Math.max(0.12, light.shadowFar / 2600));
    light.update(cam.position);
    if (light.uFogDensity) light.uFogDensity.value *= 1;
    const fogK = h > 6000 ? 0 : 0.3 * (1 - h / 6000);
    if (light.uFogDensity) light.uFogDensity.value = light.state.fogDensity * fogK;
    trees.userData.update(cam.position, q);
    trackMat.visible = true;
    moveTrams(T, cam.position);
    uW.value = Math.max(4, D0 * (isTop ? 0.0021 : 0.003));
    if (h < 420) {
      far.copy(cam.position);
      if (mode === 'city' && !fly) far.lerp(ctl.target, 0.6);
      far.y = 0;
      fillStreets(far);
      nearTrees?.userData.update(far, h < 260 ? (ultra ? 380 : phone ? 90 : 240) : 0, season);
    } else nearTrees?.userData.update(far, 0, season);
    if (h >= 420 && crowds.length) {
      clear();
      cAt.x = 1e9;
    }
    for (const { g, i } of ships) {
      const a = T * 0.012 + i * 1.7,
        r = 2200 + i * 1500;
      g.position.set(Math.cos(a) * r + 300, 420 + i * 70, Math.sin(a) * r + 1800);
      g.rotation.y = -a;
      g.visible = !isTop;
    }
    moveCalls(T);
    clock.value = uClock.value = T;
    hills.userData.update(cam.position);
    quarters.userData.update(cam.position);
    if (folk) {
      if (low) {
        far.copy(cam.position);
      }
      folk.update(dt, T, far, h < 90 ? (phone ? 32 : 62) : 0, extra);
    }
    if (aoP) aoP.radius.value = Math.max(2, Math.min(60, D0 * 0.012));
    post.update();
    postU?.update();
    label();
    (ultra && pipeU && !isTop ? pipeU : pipe).render();
    if (dt > (ultra ? 0.0245 : 0.034) && frames > 60) {
      if (++slow > 50) {
        slow = 0;
        if (ultra) setUltra(false);
        else if (dpr > 1.01) renderer.setPixelRatio((dpr = Math.max(1, dpr - 0.35)));
        else if (q > 0.5) q -= 0.25;
        else if (shadows) {
          shadows = false;
          light.sunLight.castShadow = false;
        }
      }
    } else slow = Math.max(0, slow - 0.5);
  }
  await renderer.compileAsync(scene, cam).catch(() => {});
  renderer.setAnimationLoop(frame);
  setTimeout(() => {
    $('#load').classList.add('off');
    setTimeout(() => $('#load').remove(), 900);
  }, 500);
  if (!calm)
    intro = setTimeout(() => {
      intro = 0;
      setMode('city');
    }, 5200);
  window.__o = {
    pl,
    keys,
    hop,
    cam,
    ctl,
    setMode,
    setTime,
    setSeason,
    go,
    SPOT,
    THREE,
    scene,
    renderer,
    stop: () => {
      clearTimeout(intro);
      intro = 0;
      fly = null;
    },
    set ride(k) {
      rideK = k;
      rideD = 900;
      setMode('ride');
    },
    get info() {
      return {
        frames,
        ultra,
        dpr,
        q,
        shadows,
        backend: renderer.backend.constructor.name,
        calls: renderer.info.render.drawCalls,
        tris: renderer.info.render.triangles,
        trees: trees.userData.total,
      };
    },
    set tour(t) {
      tourT = t;
    },
  };
}
import { vec2 as vec2i } from 'three/tsl';
start().catch((e) => {
  console.error(e);
  $('#load p').textContent =
    'The city could not be drawn here. It needs WebGPU or WebGL 2: try a recent Chrome, Safari or Firefox. (' +
    e.message +
    ')';
});
