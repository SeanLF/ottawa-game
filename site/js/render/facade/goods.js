import * as THREE from 'three/webgpu';
import { chance } from '../../core/lots.js';

const SIZE = 256;
export const COLUMNS = 8;
export const ROWS = 5;
const FLOOR = 97;
const WOOD = '#7a5534';
const DEEP = '#4a3422';
const IRON = '#2c2e30';
const CLOTHS = ['#8c2f22', '#22364c', '#c99a35', '#4f6b3f', '#d9cdb2', '#5b2f45', '#3c7a80', '#b86a3c'];

function brush(ink) {
  let turn = 0;
  const any = (list) => list[Math.floor(chance(++turn, 41) * list.length)];
  const some = (from, to) => from + chance(++turn, 43) * (to - from);
  const box = (x, y, w, h, colour) => {
    ink.fillStyle = colour;
    ink.fillRect(x, y, w, h);
  };
  const disc = (x, y, r, colour, flat = 1) => {
    ink.fillStyle = colour;
    ink.beginPath();
    ink.ellipse(x, y, r, r * flat, 0, 0, Math.PI * 2);
    ink.fill();
  };
  const ring = (x, y, r, wide, colour) => {
    ink.strokeStyle = colour;
    ink.lineWidth = wide;
    ink.beginPath();
    ink.arc(x, y, r, 0, Math.PI * 2);
    ink.stroke();
  };
  const line = (points, wide, colour) => {
    ink.strokeStyle = colour;
    ink.lineWidth = wide;
    ink.lineCap = ink.lineJoin = 'round';
    ink.beginPath();
    for (let k = 0; k < points.length; k += 2) ink.lineTo(points[k], points[k + 1]);
    ink.stroke();
  };
  const shape = (points, colour) => {
    ink.fillStyle = colour;
    ink.beginPath();
    for (let k = 0; k < points.length; k += 2) ink.lineTo(points[k], points[k + 1]);
    ink.fill();
  };
  const row = (from, to, step, draw) => {
    for (let x = from, k = 0; x < to; x += step, k++) draw(x, k);
  };
  const bench = (y, colour = WOOD) => {
    box(0, y, 100, 4, colour);
    box(0, y + 4, 100, FLOOR + 3 - y, DEEP);
    row(4, 100, 24, (x) => box(x, y + 8, 18, FLOOR - y - 10, '#59402b'));
  };
  const shelves = (levels, draw) => {
    for (const y of levels) {
      draw(y);
      box(0, y, 100, 2.4, WOOD);
    }
  };
  const person = (x, y, size, coat) => {
    disc(x, y - size * 1.5, size * 0.42, any(['#c79a78', '#7d5238', '#e0b896', '#5a3a28']));
    disc(x, y - size * 1.68, size * 0.42, any(['#2a211c', '#6a4a30', '#b8924f', '#8f8a84']), 0.7);
    shape([x - size * 0.7, y, x - size * 0.5, y - size, x + size * 0.5, y - size, x + size * 0.7, y], coat);
  };
  return { any, some, box, disc, ring, line, shape, row, bench, shelves, person, ink };
}

const bottle = ({ box, disc }, x, y, h, glass, label) => {
  box(x, y - h, 6, h, glass);
  disc(x + 3, y - h, 3, glass);
  box(x + 1.8, y - h - 8, 2.4, 9, glass);
  box(x + 0.6, y - h * 0.62, 4.8, h * 0.34, label);
};
const pot = ({ shape }, x, y, w, h, colour) =>
  shape([x - w * 0.36, y, x + w * 0.36, y, x + w * 0.5, y - h, x - w * 0.5, y - h], colour);
const hanger = ({ line, shape }, x, y, w, h, colour, flare) => {
  line([x, y - 5, x, y], 0.8, IRON);
  shape(
    [
      x - w * 0.2,
      y,
      x + w * 0.2,
      y,
      x + w * 0.62,
      y + h * 0.3,
      x + w * 0.44,
      y + h * 0.38,
      x + w * flare,
      y + h,
      x - w * flare,
      y + h,
      x - w * 0.44,
      y + h * 0.38,
      x - w * 0.62,
      y + h * 0.3,
    ],
    colour,
  );
};
const guitar = ({ disc, box, line }, x, y, colour) => {
  disc(x, y, 9, colour);
  disc(x, y - 12, 6.6, colour);
  disc(x, y - 5, 2.8, '#1f1a16');
  box(x - 1.2, y - 44, 2.4, 34, DEEP);
  box(x - 2.4, y - 50, 4.8, 8, '#1f1a16');
  line([x, y - 42, x, y + 4], 0.4, '#e3dccb');
};
const bicycle = ({ ring, line }, x, y, r, colour) => {
  for (const side of [-1, 1]) ring(x + side * r * 1.35, y, r, 1.6, '#1f2022');
  const [back, front] = [x - r * 1.35, x + r * 1.35];
  line([back, y, x - r * 0.4, y - r * 1.2, x + r * 0.9, y - r * 1.25, x, y, back, y], 2, colour);
  line([x - r * 0.4, y - r * 1.2, x, y], 2, colour);
  line([front, y, x + r * 0.85, y - r * 1.65, x + r * 1.3, y - r * 1.75], 1.8, colour);
  line([x - r * 0.75, y - r * 1.5, x - r * 0.2, y - r * 1.5], 2.6, '#1f1a16');
};
const leaves = ({ disc, line, some, any }, x, y, spread, tall, greens) => {
  for (let k = 0; k < 9; k++) {
    const [dx, dy] = [some(-spread, spread), some(tall * 0.35, tall)];
    line([x, y, x + dx * 0.5, y - dy * 0.7, x + dx, y - dy], 0.8, '#3f5a2c');
    disc(x + dx, y - dy, some(2.4, 4.4), any(greens), 0.7);
  }
};
const GREENS = ['#4f6b3f', '#6f8a45', '#38533a', '#87a050'];

const DRAW = {
  bread(b) {
    b.shelves([38, 62], (y) =>
      b.row(4, 92, 15, (x) => b.disc(x + 7, y - 4.5, 7, b.any(['#b87a3c', '#c98f4a', '#94592b']), 0.68)),
    );
    b.bench(84);
    b.shape([6, 84, 40, 84, 36, 68, 10, 68], '#a5825c');
    b.row(10, 36, 5, (x) => b.line([x, 76, x + b.some(-5, 5), b.some(44, 52)], 4.4, b.any(['#c08a48', '#a9682f'])));
    b.row(50, 94, 14, (x) => b.disc(x + 4, 78, 7, '#c98f4a', 0.75));
  },
  cakes(b) {
    b.bench(82, '#d9cdb2');
    b.row(6, 90, 31, (x, k) => {
      const icing = ['#e3b7b0', '#f0e6d0', '#7a4a30'][k];
      b.box(x + 10, 70, 3, 12, '#cdd3cf');
      b.disc(x + 11, 70, 13, '#cdd3cf', 0.14);
      b.box(x + 1, 54, 21, 15, icing);
      b.disc(x + 11.5, 54, 10.5, b.any(['#f7efe0', '#c2603a']), 0.22);
      b.row(x + 4, x + 21, 5, (c) => b.disc(c, 51.5, 1.7, '#a3282a'));
    });
    b.shelves([34], (y) =>
      b.row(4, 94, 9, (x) => b.disc(x + 4, y - 3, 3.6, b.any(['#d98c9a', '#c99a35', '#7a4a30', '#9fb58a']))),
    );
  },
  fruit(b) {
    b.row(0, 100, 25, (x, k) => {
      const colour = ['#c2412e', '#d98f2b', '#6f8a3a', '#7a2f4a'][k];
      b.shape([x + 1, 74, x + 24, 74, x + 24, 88, x + 1, 88], WOOD);
      for (let n = 0; n < 22; n++) b.disc(x + b.some(3, 22), b.some(62, 75), 3.1, n % 4 ? colour : '#e0b04a');
      b.box(x + 1, 74, 23, 3, '#a5825c');
      b.box(x + 1, 81, 23, 3, '#a5825c');
      b.box(x + 9, 52, 9, 6, '#f0ead8');
    });
    b.shelves([44], (y) => b.row(3, 96, 7, (x) => b.disc(x + 3, y - 3, 3.4, b.any(['#d9b93a', '#8aa04a', '#b8452f']))));
    b.box(0, 88, 100, 12, DEEP);
  },
  meat(b) {
    b.line([0, 12, 100, 12], 1.6, '#8f9598');
    b.row(8, 98, 15, (x, k) => {
      b.line([x, 12, x, 18], 1, '#8f9598');
      if (k % 3 === 1) b.shape([x - 5, 18, x + 5, 18, x + 7, 46, x, 54, x - 7, 46], '#a4443a');
      else b.row(18, 46, 8, (y) => b.disc(x, y + 3, 3.2, '#8c3a30', 1.4));
    });
    b.bench(80, '#cdd3cf');
    b.row(3, 96, 16, (x) => b.disc(x + 7, 76, 7, b.any(['#b5483c', '#c9685a', '#d9948a']), 0.55));
  },
  fish(b) {
    b.bench(82, '#b9c6c8');
    b.shape([0, 82, 100, 82, 100, 70, 0, 74], '#dfe8ea');
    b.row(6, 92, 14, (x) => {
      const y = b.some(66, 74);
      b.disc(x + 5, y, 6.5, b.any(['#8c9ba0', '#c98a72', '#6f8790']), 0.4);
      b.shape([x + 10, y, x + 14, y - 3, x + 14, y + 3], '#7d8c92');
      b.disc(x + 1, y - 0.6, 0.7, '#1f2022');
    });
    b.box(24, 26, 52, 22, '#22364c');
    b.disc(48, 37, 13, '#dfe8ea', 0.42);
    b.shape([59, 37, 69, 30, 69, 44], '#dfe8ea');
  },
  cheese(b) {
    b.shelves([36, 60], (y) =>
      b.row(4, 90, 22, (x) => {
        b.box(x, y - 9, 18, 9, b.any(['#d9a93a', '#e3cf8f', '#c2603a']));
        b.disc(x + 9, y - 9, 9, '#ecdca0', 0.22);
      }),
    );
    b.bench(84);
    b.row(6, 90, 30, (x) => {
      b.shape([x, 84, x + 24, 84, x + 24, 70], '#e0b23f');
      b.disc(x + 15, 80, 1.8, '#a97f22');
      b.disc(x + 20, 77, 1.4, '#a97f22');
    });
  },
  jars(b) {
    b.shelves([28, 48, 68, 90], (y) =>
      b.row(2, 96, 8, (x) => {
        const h = b.some(8, 14);
        b.box(x, y - h, 6.4, h, b.any(['#a3392c', '#c99a35', '#4f6b3f', '#d9cdb2', '#34536f', '#8a5a34']));
        b.box(x, y - h * 0.62, 6.4, h * 0.3, '#efe6d0');
      }),
    );
  },
  bottles(b) {
    b.shelves([36, 64, 92], (y) =>
      b.row(2, 95, 8.4, (x) =>
        bottle(b, x, y, b.some(11, 15), b.any(['#2f4a36', '#5a2a2a', '#7a5a2a', '#8fa8a0']), '#e8dcc0'),
      ),
    );
  },
  glasses(b) {
    b.box(4, 14, 92, 70, '#d9d3c4');
    for (const y of [26, 42, 58, 74])
      b.row(10, 92, 21, (x) => {
        const frame = b.any(['#2a2a2c', '#7a3a24', '#22364c']);
        b.ring(x + 3, y, 3.8, 1.2, frame);
        b.ring(x + 12, y, 3.8, 1.2, frame);
        b.line([x + 6.8, y - 0.6, x + 8.2, y - 0.6], 1, frame);
      });
    b.box(0, 84, 100, 16, DEEP);
  },
  waiting(b) {
    b.box(20, 20, 26, 20, '#8fa893');
    b.box(56, 18, 18, 24, '#c9b48a');
    b.row(6, 90, 23, (x, k) => {
      b.box(x, 62, 18, 5, '#5d7f93');
      b.box(x, 76, 18, 4, '#5d7f93');
      b.line([x + 2, 80, x + 2, FLOOR], 1.4, IRON);
      b.line([x + 16, 80, x + 16, FLOOR], 1.4, IRON);
      if (k % 3 === 1) b.person(x + 9, 78, 13, b.any(CLOTHS));
    });
  },
  mirrors(b) {
    b.row(4, 96, 48, (x, k) => {
      b.disc(x + 20, 34, 15, '#c99a35', 1.25);
      b.disc(x + 20, 34, 13, '#b9cdd0', 1.27);
      b.shape([x + 10, 62, x + 30, 62, x + 32, 80, x + 8, 80], '#7a3240');
      b.line([x + 20, 80, x + 20, 94], 3, '#9aa0a2');
      b.disc(x + 20, 95, 9, '#9aa0a2', 0.2);
      if (k) b.person(x + 20, 78, 15, '#d9cdb2');
    });
  },
  barber(b) {
    b.row(8, 40, 6, (x) => b.box(x, 18, 3, 40, x % 4 ? '#b3372c' : '#2f4f7a'));
    b.box(6, 14, 8, 4, '#c99a35');
    b.box(20, 20, 60, 30, '#b9cdd0');
    b.shape([42, 52, 64, 50, 66, 74, 44, 76], '#7a2a24');
    b.disc(52, 48, 6, '#7a2a24', 0.7);
    b.box(38, 74, 34, 6, '#5a1f1c');
    b.line([54, 80, 54, 94], 4, '#aab0b2');
    b.disc(54, 95, 12, '#aab0b2', 0.2);
    b.person(82, 90, 18, '#e8e2d2');
  },
  washers(b) {
    b.row(1, 98, 33, (x) => {
      for (const y of [30, 64]) {
        b.box(x, y, 31, 32, '#d3d6d2');
        b.box(x + 2, y + 2, 27, 4, '#8f9a9c');
        b.disc(x + 15.5, y + 19, 10.5, '#7d8a8e');
        b.disc(x + 15.5, y + 19, 8, '#2b3a44');
        b.disc(x + b.some(12, 18), y + 21, 5, b.any(CLOTHS), 0.7);
      }
    });
  },
  cloth(b) {
    b.shelves([30, 52, 74], (y) =>
      b.row(2, 94, 16, (x) => {
        const colour = b.any(CLOTHS);
        b.box(x, y - 12, 14, 12, colour);
        b.box(x, y - 8, 14, 1.4, '#efe6d0');
        b.disc(x + 7, y - 12, 7, colour, 0.25);
      }),
    );
    b.bench(86);
    b.row(8, 92, 18, (x) => b.disc(x, 81, 6, b.any(CLOTHS)));
  },
  shoes(b) {
    b.shelves([34, 58, 84], (y) =>
      b.row(3, 92, 18, (x) => {
        const hide = b.any(['#5a3420', '#2a211c', '#8a4a2a', '#7a2a24']);
        b.shape([x, y, x, y - 12, x + 6, y - 12, x + 7, y - 6, x + 14, y - 4, x + 14, y], hide);
        b.box(x, y - 1.4, 14, 1.4, '#1a1614');
      }),
    );
  },
  tools(b) {
    b.box(3, 10, 94, 58, '#a5825c');
    b.row(9, 92, 14, (x, k) => {
      if (k % 3 === 0) {
        b.box(x, 22, 3, 32, WOOD);
        b.box(x - 5, 16, 13, 7, IRON);
      } else if (k % 3 === 1) {
        b.ring(x + 2, 22, 4.4, 2.6, '#8f9598');
        b.box(x, 26, 4, 30, '#8f9598');
      } else {
        b.shape([x, 20, x + 9, 24, x + 5, 56, x, 56], '#b9c0c2');
        b.box(x - 1, 14, 9, 9, '#8a3a24');
      }
    });
    b.bench(80);
    b.row(6, 94, 17, (x) => b.box(x, 70, 13, 10, b.any(['#b8452f', '#c99a35', '#4a5a66'])));
  },
  bikes(b) {
    b.line([0, 6, 100, 6], 1.6, IRON);
    b.line([30, 6, 30, 22], 0.8, IRON);
    b.line([62, 6, 62, 22], 0.8, IRON);
    bicycle(b, 46, 36, 13, '#c2412e');
    bicycle(b, 30, 84, 13, '#2f5a6a');
    b.ring(82, 78, 12, 2, '#1f2022');
    b.ring(88, 82, 12, 2, '#1f2022');
  },
  skis(b) {
    b.row(6, 44, 7, (x) => b.line([x, 94, x, 14, x + 2, 9], 3.4, b.any(['#b8452f', '#d9cdb2', '#22364c', '#c99a35'])));
    b.shape([50, 26, 96, 26, 88, 36, 58, 36], '#8c2f22');
    b.line([50, 26, 96, 26], 1.4, '#c9a86a');
    b.row(54, 94, 14, (x) => {
      b.shape([x, 66, x + 5, 66, x + 6, 74, x + 12, 76, x + 12, 80, x, 80], '#2a2a2c');
      b.line([x - 1, 83, x + 13, 83], 1.4, '#cdd6d8');
    });
    b.bench(86);
  },
  dresses(b) {
    b.line([0, 14, 100, 14], 1.6, '#8f9598');
    b.row(10, 98, 13, (x, k) => hanger(b, x, 19, 11, k % 2 ? 46 : 32, b.any(CLOTHS), k % 2 ? 0.7 : 0.42));
    b.row(20, 90, 50, (x) => {
      hanger(b, x, 58, 15, 28, b.any(CLOTHS), 0.6);
      b.disc(x, 54, 3.4, '#d9cdb2', 1.2);
      b.line([x, 86, x, 96], 2, DEEP);
    });
  },
  books(b) {
    b.shelves([26, 46, 66], (y) =>
      b.row(1, 97, 3.4, (x) => {
        const h = b.some(9, 15);
        b.box(x, y - h, 3, h, b.any([...CLOTHS, '#6a4a30', '#2a2a2c']));
      }),
    );
    b.bench(86);
    b.row(5, 92, 18, (x) => {
      const cover = b.any(CLOTHS);
      b.box(x, 70, 12, 16, cover);
      b.box(x + 2, 73, 8, 3, '#efe6d0');
    });
  },
  records(b) {
    for (const y of [10, 34])
      b.row(3, 92, 24, (x) => {
        b.box(x, y, 21, 21, b.any([...CLOTHS, '#d9a7a0']));
        b.disc(x + 10.5, y + 10.5, b.some(4, 8), b.any(['#1f1f21', '#efe6d0', '#c2603a']));
      });
    b.bench(72);
    b.row(2, 98, 2.6, (x) => b.box(x, 62, 2, 10, b.any(CLOTHS)));
  },
  guitars(b) {
    b.row(14, 98, 24, (x) => guitar(b, x, 60, b.any(['#b87333', '#7a2f1f', '#d3a45a', '#2a2a2c'])));
    b.disc(26, 88, 9, '#8c2f22');
    b.disc(26, 88, 7, '#e8dcc0');
    b.box(48, 78, 40, 19, IRON);
    b.disc(68, 88, 7, '#4a4e50');
  },
  toys(b) {
    b.shelves([36, 60], (y) =>
      b.row(4, 92, 19, (x, k) => {
        if (k % 2) {
          b.disc(x + 6, y - 6, 6, '#a9743f');
          b.disc(x + 6, y - 14, 4.4, '#a9743f');
          b.disc(x + 2.6, y - 18, 1.8, '#a9743f');
          b.disc(x + 9.4, y - 18, 1.8, '#a9743f');
        } else
          b.row(0, 3, 1, (n) =>
            b.box(x + n * 1.5, y - 6 - n * 6, 7, 6, b.any(['#c2412e', '#d9b93a', '#2f6f8a', '#4f8a4a'])),
          );
      }),
    );
    b.bench(84);
    b.box(10, 74, 16, 7, '#c2412e');
    b.box(28, 71, 12, 10, '#2f6f8a');
    b.box(42, 74, 14, 7, '#d9b93a');
    b.row(13, 58, 9, (x) => b.disc(x, 82, 2.4, '#1f1f21'));
    b.disc(76, 75, 9, '#c2603a');
    b.disc(76, 75, 9, '#efe6d0', 0.3);
  },
  flowers(b) {
    b.row(10, 98, 20, (x, k) => {
      const blooms = [
        ['#d95a6a', '#e8a0a8'],
        ['#e0b23f', '#f0d98a'],
        ['#8a6ab0', '#b79ad0'],
        ['#e8e2d2', '#f7f2e6'],
        ['#c2412e', '#e07a4a'],
      ][k];
      leaves(b, x, 80, 10, 38, GREENS);
      for (let n = 0; n < 12; n++) b.disc(x + b.some(-10, 10), b.some(38, 66), b.some(2.2, 3.8), b.any(blooms));
      pot(b, x, 96, 15, 18, '#8f9a9c');
    });
  },
  plants(b) {
    b.shelves([40], (y) =>
      b.row(12, 96, 25, (x) => {
        leaves(b, x, y - 8, 9, 20, GREENS);
        pot(b, x, y, 11, 9, '#b5623c');
      }),
    );
    b.row(14, 98, 36, (x) => {
      leaves(b, x, 84, 14, 38, GREENS);
      pot(b, x, 97, 17, 14, b.any(['#b5623c', '#d9cdb2', '#5d7f93']));
    });
  },
  chairs(b) {
    b.line([20, 40, 20, 62, 38, 62], 3, WOOD);
    b.box(20, 44, 3, 53, WOOD);
    b.box(20, 66, 22, 4, '#c08a48');
    b.box(38, 70, 3, 27, WOOD);
    b.box(52, 60, 44, 4, '#8a5a34');
    b.box(55, 64, 3, 33, '#8a5a34');
    b.box(90, 64, 3, 33, '#8a5a34');
    b.line([74, 60, 74, 38], 2, '#c99a35');
    b.shape([64, 38, 84, 38, 79, 22, 69, 22], '#e8d6a8');
    b.box(4, 14, 30, 18, '#5d6b4a');
    b.box(7, 17, 24, 12, '#c9b48a');
  },
  pots(b) {
    b.shelves([34, 62, 90], (y) =>
      b.row(9, 98, 20, (x, k) => {
        const clay = b.any(['#b5623c', '#3c6a78', '#d3c7a8', '#6a4a30', '#8c9b6a']);
        if ((k + y) % 3) b.disc(x, y - 7, 7, clay, 1);
        else pot(b, x, y, 14, 13, clay);
        b.box(x - 3, y - 17, 6, 4, clay);
        b.box(x - 6.6, y - 8, 13.2, 1.4, '#efe6d0');
      }),
    );
  },
  screens(b) {
    b.row(4, 92, 32, (x) => {
      b.box(x, 14, 28, 18, '#17191b');
      b.box(x + 1.5, 15.5, 25, 15, b.any(['#3c7a80', '#5b6fa0', '#b8703c']));
    });
    b.bench(66, '#cdd3cf');
    b.row(6, 94, 12, (x) => {
      b.box(x, 50, 8, 15, '#17191b');
      b.box(x + 1, 51.5, 6, 11.5, b.any(['#8ab4c8', '#d9b98a', '#a0c48a']));
    });
  },
  pets(b) {
    b.box(4, 22, 42, 28, '#2f6f8a');
    b.box(4, 46, 42, 4, '#c9b48a');
    b.row(10, 42, 11, (x) => b.disc(x, b.some(28, 42), 3, '#e08a3a', 0.6));
    b.ring(74, 36, 14, 1.4, '#c99a35');
    b.row(64, 86, 5, (x) => b.line([x, 24, x, 48], 0.8, '#c99a35'));
    b.disc(74, 40, 4, '#d9c93a');
    b.bench(84);
    b.disc(30, 80, 15, '#8a5a34', 0.4);
    b.disc(30, 75, 9, '#4a4440', 0.7);
    b.disc(40, 70, 5, '#4a4440');
    b.shape([36, 67, 38, 60, 41, 66], '#4a4440');
    b.shape([41, 66, 44, 60, 45, 68], '#4a4440');
    b.box(62, 66, 24, 18, '#d9cdb2');
    b.box(65, 70, 18, 6, '#8c2f22');
  },
  pictures(b) {
    b.row(5, 90, 34, (x, k) => {
      const [y, h] = k % 2 ? [22, 44] : [30, 30];
      b.box(x, y, 26, h, k % 2 ? '#c99a35' : IRON);
      b.box(x + 2.5, y + 2.5, 21, h - 5, b.any(['#d9cdb2', '#8fb0b8', '#c98a5a']));
      b.shape(
        [x + 2.5, y + h - 2.5, x + 10, y + h * 0.45, x + 16, y + h * 0.7, x + 23.5, y + h * 0.5, x + 23.5, y + h - 2.5],
        b.any(CLOTHS),
      );
      b.disc(x + 18, y + h * 0.28, 2.6, '#e8c060');
    });
    b.box(30, 84, 40, 4, WOOD);
    b.box(34, 88, 3, 10, WOOD);
    b.box(63, 88, 3, 10, WOOD);
  },
  desks(b) {
    b.row(0, 100, 50, (x) => {
      b.person(x + 22, 74, 14, b.any(CLOTHS));
      b.box(x + 2, 72, 42, 3, '#c9a86a');
      b.box(x + 5, 75, 2, 22, IRON);
      b.box(x + 39, 75, 2, 22, IRON);
      b.box(x + 27, 62, 13, 9, '#2a2c2e');
      b.line([x + 8, 72, x + 8, 58, x + 14, 54], 1.4, IRON);
      b.disc(x + 15, 55, 3.4, '#e8c060', 0.7);
    });
  },
  weights(b) {
    b.box(4, 12, 92, 44, '#b9cdd0');
    b.person(30, 74, 18, '#c2412e');
    b.line([6, 40, 54, 40], 2, '#8f9598');
    b.disc(8, 40, 8, IRON);
    b.disc(52, 40, 8, IRON);
    b.shelves([76, 92], (y) =>
      b.row(58, 96, 13, (x) => {
        b.box(x, y - 4.4, 10, 2, '#8f9598');
        b.box(x, y - 7, 3, 7, IRON);
        b.box(x + 7.4, y - 7, 3, 7, IRON);
      }),
    );
  },
  parcels(b) {
    b.shelves([34, 60, 90], (y) =>
      b.row(2, 88, 17, (x) => {
        const h = b.some(9, 17);
        b.box(x, y - h, 14, h, b.any(['#b08a5a', '#c9a878', '#9a7448', '#d9cdb2']));
        b.box(x + 6, y - h, 1.8, h, '#8c2f22');
      }),
    );
  },
  tables(b) {
    b.row(0, 100, 50, (x) => {
      b.person(x + 9, 82, 14, b.any(CLOTHS));
      b.person(x + 41, 82, 14, b.any(CLOTHS));
      b.disc(x + 25, 74, 15, '#d9cdb2', 0.16);
      b.box(x + 24, 75, 2.4, 21, IRON);
      b.disc(x + 25, 96, 8, IRON, 0.2);
      b.box(x + 18, 68, 4, 5, '#efe6d0');
      b.box(x + 27, 64, 2.6, 9, '#2f4a36');
      b.disc(x + 32, 72.4, 4, '#efe6d0', 0.3);
    });
  },
  bar(b) {
    b.shelves([24, 44], (y) =>
      b.row(2, 95, 7, (x) =>
        bottle(b, x, y, b.some(7, 11), b.any(['#7a5a2a', '#2f4a36', '#8c3a24', '#9fb8b0']), '#e8dcc0'),
      ),
    );
    b.row(12, 96, 26, (x) => b.person(x, 78, 14, b.any(CLOTHS)));
    b.bench(76, '#8a4a24');
    b.row(20, 92, 26, (x) => {
      b.box(x, 68, 5, 8, '#d9982f');
      b.box(x, 66, 5, 2.4, '#f4ecd6');
    });
  },
  arcade(b) {
    b.row(3, 94, 33, (x) => {
      const paint = b.any(['#8c2f22', '#22364c', '#5b2f45', '#3c7a80']);
      b.shape([x, 24, x + 26, 24, x + 26, FLOOR, x, FLOOR], paint);
      b.box(x + 2, 27, 22, 7, '#e8c060');
      b.box(x + 4, 38, 18, 18, '#101418');
      for (let n = 0; n < 7; n++)
        b.disc(x + b.some(6, 20), b.some(41, 53), 1.3, b.any(['#6af0c8', '#ff7ab8', '#ffd24a']));
      b.shape([x - 2, 66, x + 28, 66, x + 26, 60, x, 60], '#1f1f21');
      b.disc(x + 8, 60, 2, '#ff4a3a');
    });
  },
  digits({ ink }) {
    ink.fillStyle = '#1f2022';
    ink.font = '700 44px Georgia, "Times New Roman", serif';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    for (let d = 0; d < 10; d++) ink.fillText(`${d}`, (d % 5) * 20 + 10, Math.floor(d / 5) * 50 + 27, 19);
  },
  papered(b) {
    b.row(0, 100, 25, (x) => {
      for (const y of [0, 34, 67]) {
        b.box(x, y, 26, 35, b.any(['#b9ae94', '#c6bca4', '#aca188']));
        b.box(x + 3, y + 4, 19, 3.4, '#6d675a');
        b.row(y + 10, y + 32, 2.6, (v) => {
          b.box(x + 3, v, 8.6, 1, '#8d8674');
          b.box(x + 13.4, v, 8.6, 1, '#8d8674');
        });
        b.line([x + 25, y, x + 25, y + 34], 0.5, '#8d8674');
      }
    });
  },
};

export function makeGoods(names) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [COLUMNS * SIZE, ROWS * SIZE];
  const ink = canvas.getContext('2d');
  names.forEach((name, k) => {
    if (!DRAW[name]) return;
    ink.save();
    ink.translate((k % COLUMNS) * SIZE, Math.floor(k / COLUMNS) * SIZE);
    ink.beginPath();
    ink.rect(0, 0, SIZE, SIZE);
    ink.clip();
    ink.scale(SIZE / 100, SIZE / 100);
    DRAW[name](brush(ink));
    ink.restore();
  });
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
