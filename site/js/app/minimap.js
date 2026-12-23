import { html, render } from 'lit-html';
import { cellsNear, gridIndex, onRim, placeAt, stationLine, viewRadius } from '../core/minimap.js';
import { LINE_COLOURS } from '../render/overlay.js';

const PAINT = {
  street: '#fbfaf5',
  built: '#c9c1b2',
  park: '#b4d39c',
  square: '#efcf8c',
  water: '#72b2dc',
  green: '#c6deb0',
  tram: '#587d78',
  ink: '#10222e',
  white: '#ffffff',
  me: '#d1006a',
  target: '#ffb020',
  friend: '#6a3fa0',
  warden: '#e0201b',
};
const KINDS = [PAINT.built, PAINT.park, PAINT.square, PAINT.square];
const EVERY = 50;
const CLOSE = 105;
const ZOOM = 0.16;
const LOOKS = { far: 50, wide: 1.15 };
const ARROW = 'M0 -10 L7.5 8 L0 4 L-7.5 8 Z';

function addRing(path, ring) {
  for (let i = 0; i < ring.length; i += 2) path[i ? 'lineTo' : 'moveTo'](ring[i], ring[i + 1]);
}

function shape(rings, closed) {
  const path = new Path2D();
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    addRing(path, ring);
    if (closed) path.closePath();
    for (let i = 0; i < ring.length; i += 2) {
      box[0] = Math.min(box[0], ring[i]);
      box[1] = Math.min(box[1], ring[i + 1]);
      box[2] = Math.max(box[2], ring[i]);
      box[3] = Math.max(box[3], ring[i + 1]);
    }
  }
  return { path, box };
}

const touches = ([x0, z0, x1, z1], x, z, r) => x0 < x + r && x1 > x - r && z0 < z + r && z1 > z - r;

function disc(ctx, x, y, r, fill, edge = PAINT.white, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function station(ctx, x, y, r, colours) {
  disc(ctx, x, y, r + 2, PAINT.white, PAINT.ink, 1);
  const n = colours.length || 1;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, (i / n - 0.25) * 2 * Math.PI, ((i + 1) / n - 0.25) * 2 * Math.PI);
    ctx.fillStyle = colours[i] ?? PAINT.ink;
    ctx.fill();
  }
}

function pointer(ctx, arrow, x, y, turn, fill, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = fill === PAINT.me ? PAINT.white : PAINT.ink;
  ctx.stroke(arrow);
  ctx.fillStyle = fill;
  ctx.fill(arrow);
  ctx.restore();
}

function gaze(ctx, x, y, turn, reach, sees) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, reach);
  glow.addColorStop(0, sees ? '#e0201bb0' : '#e0201b70');
  glow.addColorStop(1, '#e0201b00');
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, reach, turn - Math.PI / 2 - LOOKS.wide, turn - Math.PI / 2 + LOOKS.wide);
  ctx.closePath();
  ctx.fillStyle = glow;
  ctx.fill();
}

function words(ctx, text, x, y, size, colour = PAINT.ink) {
  ctx.font = `600 ${size}px Jost, Futura, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PAINT.white;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

function backing(canvas, width, height) {
  const ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

function extent(points) {
  if (!points.length) return [-1000, -1000, 1000, 1000];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of points) {
    box[0] = Math.min(box[0], x - 600);
    box[1] = Math.min(box[1], z - 600);
    box[2] = Math.max(box[2], x + 600);
    box[3] = Math.max(box[3], z + 600);
  }
  return box;
}

export function makeMinimap({ G, B, host }) {
  const arrow = new Path2D(ARROW);
  const index = gridIndex(B.n, B.at);
  const cells = new Map();
  const water = G.water.map((rings) => shape(rings, true));
  const green = [...G.parks, ...G.wild].map((rings) => shape(rings, true));
  const trams = G.trams.map((t) => shape([t.p], false));
  const metro = G.metro.map((m) => ({
    ...m,
    colour: LINE_COLOURS[m.id] ?? PAINT.ink,
    ...shape([m.p.flat()], m.id === 'O'),
  }));
  const stations = G.hubs.map(([name, x, z]) => ({
    name,
    x,
    z,
    colours: metro.filter((m) => m.s.includes(name)).map((m) => m.colour),
  }));
  const bounds = extent([...Array.from({ length: B.n }, (_, i) => B.at(i)), ...G.hubs.map((h) => [h[1], h[2]])]);
  const aspect = (bounds[2] - bounds[0]) / (bounds[3] - bounds[1]);

  let at = { x: 0, z: 0, yaw: 0, target: null, friends: [], marks: [], close: false };
  let radius = viewRadius(0);
  let drawn = -EVERY;
  let size = 0;
  let speed = 0;
  let before = null;
  let place = null;
  let nearest = null;
  let city = null;

  const open = () => {
    if (dialog.open || document.querySelector('dialog[open]') || !host.checkVisibility()) return;
    dialog.showModal();
    drawCity();
  };
  const close = () => dialog.close();
  const isKey = (e) => e.key.toLowerCase() === 'm' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey;
  const inDialog = (e) => {
    e.stopPropagation();
    if (isKey(e)) close();
  };

  render(
    html`<div class="mm">
      <div class="mm-card">
        <button type="button" class="mm-open" aria-label="Open the city map" @click=${open}>
          <canvas class="mm-round" aria-hidden="true"></canvas>
        </button>
        <p class="mm-place"></p>
        <p class="mm-near"><span class="mm-station"></span><span class="mm-where"></span></p>
      </div>
      <p class="mm-title" role="status"></p>
      <dialog class="mm-dialog" aria-label="City map" @keydown=${inDialog}>
        <canvas class="mm-city" role="img" aria-label="The whole city, north up, with metro lines and you"></canvas>
        <button type="button" class="mm-close" @click=${close}>Close</button>
      </dialog>
    </div>`,
    host,
  );
  const $ = (name) => host.querySelector(`.mm-${name}`);
  const root = host.querySelector('.mm');
  const small = $('round');
  const big = $('city');
  const dialog = $('dialog');
  const title = $('title');
  const say = (name, text) => {
    const el = $(name);
    if (el.textContent !== text) el.textContent = text;
  };
  big.style.setProperty('--mm-aspect', aspect);

  function cell(key) {
    let paths = cells.get(key);
    if (paths) return paths;
    paths = KINDS.map(() => new Path2D());
    for (const i of index.get(key) ?? []) {
      const path = paths[B.park[i]] ?? paths[0];
      addRing(path, B.ring(i));
      path.closePath();
    }
    cells.set(key, paths);
    return paths;
  }

  function ground(ctx, x, z, reach, keys, perMetre) {
    for (const [shapes, colour] of [
      [green, PAINT.green],
      [water, PAINT.water],
    ]) {
      ctx.fillStyle = colour;
      for (const s of shapes) if (touches(s.box, x, z, reach)) ctx.fill(s.path, 'evenodd');
    }
    for (const key of keys)
      for (const [kind, path] of cell(key).entries()) {
        ctx.fillStyle = KINDS[kind];
        ctx.fill(path);
      }
    ctx.strokeStyle = PAINT.tram;
    ctx.lineWidth = 1.6 / perMetre;
    for (const t of trams) if (touches(t.box, x, z, reach)) ctx.stroke(t.path);
  }

  function drawSmall() {
    size ||= small.clientWidth;
    if (!size) return;
    const ctx =
      small.width === Math.round(size * (devicePixelRatio || 1)) ? small.getContext('2d') : backing(small, size, size);
    const c = size / 2;
    const rim = c - 10;
    radius += ((at.close ? CLOSE : viewRadius(speed)) - radius) * ZOOM;
    const k = c / radius;
    const { x, z, yaw, target, friends } = at;
    const north = yaw - Math.PI;
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(c, c, c - 1, 0, 2 * Math.PI);
    ctx.fillStyle = PAINT.street;
    ctx.fill();
    ctx.clip();
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(north);
    ctx.scale(k, k);
    ctx.translate(-x, -z);
    ground(ctx, x, z, radius, cellsNear(x, z, radius), k);
    ctx.restore();

    const dot = size > 160 ? 4.5 : 3.5;
    for (const s of stations) {
      if (Math.abs(s.x - x) > radius || Math.abs(s.z - z) > radius) continue;
      const p = onRim(s.x - x, s.z - z, yaw, k, c);
      if (p.off) continue;
      const closest = s.name === nearest;
      if (closest) disc(ctx, c + p.x, c + p.y, dot + 6, PAINT.white, PAINT.ink, 2.5);
      station(ctx, c + p.x, c + p.y, closest ? dot + 1 : dot, s.colours);
    }
    marked(ctx, k, c, rim);
    for (const f of friends) {
      const p = onRim(f.x - x, f.z - z, yaw, k, rim);
      disc(ctx, c + p.x, c + p.y, 4, f.colour ?? PAINT.friend);
    }
    if (target) {
      const p = onRim(target.x - x, target.z - z, yaw, k, rim - 2);
      if (p.off) pointer(ctx, arrow, c + p.x, c + p.y, Math.atan2(p.x, -p.y), PAINT.target, 0.9);
      else {
        disc(ctx, c + p.x, c + p.y, 7.5, PAINT.target, PAINT.ink, 2);
        disc(ctx, c + p.x, c + p.y, 2, PAINT.ink, PAINT.ink, 1);
      }
    }
    pointer(ctx, arrow, c, c, 0, PAINT.me, size > 160 ? 1 : 0.85);
    const n = onRim(0, -1e6, yaw, 1, c - 10);
    disc(ctx, c + n.x, c + n.y, 8, PAINT.ink, PAINT.white);
    ctx.fillStyle = PAINT.white;
    ctx.font = '600 11px Jost, Futura, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', c + n.x, c + n.y + 0.5);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(c, c, c - 1, 0, 2 * Math.PI);
    ctx.lineWidth = 2;
    ctx.strokeStyle = PAINT.ink;
    ctx.stroke();
  }

  function marked(ctx, k, c, rim) {
    const { x, z, yaw, marks } = at;
    for (const m of marks) {
      const p = onRim(m.x - x, m.z - z, yaw, k, rim);
      const [px, py] = [c + p.x, c + p.y];
      if (m.kind === 'last') {
        ctx.setLineDash([5, 4]);
        disc(ctx, px, py, Math.max(9, 16 * k), '#e0201b2e', PAINT.warden, 2);
        ctx.setLineDash([]);
        words(ctx, '?', px, py, 15, PAINT.warden);
        continue;
      }
      const turn = yaw - m.yaw;
      if (!p.off && m.kind === 'warden') gaze(ctx, px, py, turn, LOOKS.far * k, m.sees);
      if (p.off) disc(ctx, px, py, 4.5, PAINT.warden);
      else pointer(ctx, arrow, px, py, turn, PAINT.warden, 0.72);
    }
  }

  function cityBase(width, height) {
    const canvas = document.createElement('canvas');
    const ctx = backing(canvas, width, height);
    const k = width / (bounds[2] - bounds[0]);
    const px = (x) => (x - bounds[0]) * k;
    const py = (z) => (z - bounds[1]) * k;
    ctx.fillStyle = PAINT.street;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(-bounds[0], -bounds[1]);
    const mx = (bounds[0] + bounds[2]) / 2;
    const mz = (bounds[1] + bounds[3]) / 2;
    const reach = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]);
    ground(ctx, mx, mz, reach, index.keys(), k * 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [colour, wide] of [
      [PAINT.white, 5],
      [null, 2.8],
    ])
      for (const m of metro) {
        ctx.strokeStyle = colour ?? m.colour;
        ctx.lineWidth = (width > 500 ? wide : wide * 0.7) / k;
        ctx.stroke(m.path);
      }
    ctx.restore();
    for (const s of stations) station(ctx, px(s.x), py(s.z), width > 500 ? 2.5 : 1.5, s.colours);
    const taken = [];
    const free = (x, y, w) => {
      if (taken.some((t) => Math.abs(t[0] - x) < (t[2] + w) / 2 && Math.abs(t[1] - y) < 16)) return false;
      taken.push([x, y, w]);
      return true;
    };
    for (const [name, x, z] of G.districts)
      if (free(px(x), py(z), name.length * 8)) words(ctx, name, px(x), py(z), width > 500 ? 15 : 11);
    for (const m of metro) {
      const end = m.p.at(-1);
      const tag = m.id === 'O' ? 'Ring' : m.id.slice(1);
      if (end && free(px(end[0]), py(end[1]), 24)) words(ctx, tag, px(end[0]), py(end[1]), 13, m.colour);
    }
    words(ctx, 'N ↑', width - 22, 18, 15);
    return { canvas, k, width, height };
  }

  function drawCity() {
    const width = big.clientWidth;
    const height = big.clientHeight;
    if (!width || !height) return;
    if (city?.width !== width || city.height !== height) {
      city = cityBase(width, height);
      backing(big, width, height);
    }
    const ctx = big.getContext('2d');
    const px = (x) => (x - bounds[0]) * city.k;
    const py = (z) => (z - bounds[1]) * city.k;
    ctx.drawImage(city.canvas, 0, 0, width, height);
    for (const f of at.friends) disc(ctx, px(f.x), py(f.z), 5, f.colour ?? PAINT.friend);
    if (at.target) {
      disc(ctx, px(at.target.x), py(at.target.z), 8, PAINT.target, PAINT.ink, 2);
      disc(ctx, px(at.target.x), py(at.target.z), 2, PAINT.ink, PAINT.ink, 1);
    }
    ctx.beginPath();
    ctx.arc(px(at.x), py(at.z), 17, 0, 2 * Math.PI);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = PAINT.me;
    ctx.stroke();
    pointer(ctx, arrow, px(at.x), py(at.z), Math.PI - at.yaw, PAINT.me, 1.2);
    words(ctx, 'You', px(at.x), py(at.z) + 28, 15, PAINT.me);
  }

  function lines() {
    const next = placeAt(G.districts, at.x, at.z, place);
    if (next !== place) {
      if (place && next) announce(next);
      place = next;
    }
    say('place', place ?? '');
    const near = stationLine(G.hubs, at.x, at.z, at.yaw);
    nearest = near?.name ?? null;
    say('station', near?.name ?? '');
    say('where', near?.where ?? '');
  }

  function announce(name) {
    title.textContent = name;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fade = [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }];
    title.animate(calm ? [{ opacity: 1 }, { opacity: 1 }] : fade, 2000);
  }

  return {
    open,
    update({ x, z, yaw, target = null, friends = [], marks = [], close = false }) {
      at = { x, z, yaw, target, friends, marks, close };
      const now = performance.now();
      if (root.hidden || now - drawn < EVERY) return;
      drawn = now;
      if (before) {
        const dt = (now - before.now) / 1000;
        const moved = Math.hypot(x - before.x, z - before.z);
        if (moved < 30 + dt * 40) speed += (moved / dt - speed) * Math.min(1, dt * 1.5);
      }
      before = { x, z, now };
      lines();
      if (dialog.open) drawCity();
      else drawSmall();
    },
    resize() {
      size = 0;
      city = null;
      drawn = -EVERY;
      if (dialog.open) drawCity();
    },
    visible(on) {
      root.hidden = !on;
      if (!on) close();
    },
  };
}
