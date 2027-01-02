const SIZE = 256,
  TAU = Math.PI * 2;
export const ACROSS = 4,
  DOWN = 3,
  IRONS = 4,
  GRATE = 4,
  MOTIFS = 6,
  FIRST = 5,
  STUDS = 11;
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const IRON = "#3b3a39",
  LINE = "#2e3436",
  CREAM = "#efe6d3";
const disc = (p: Pen, r: number, fill: string) => {
  p.fillStyle = fill;
  p.beginPath();
  p.arc(0, 0, r, 0, TAU);
  p.fill();
};
const ring = (p: Pen, r: number, wide: number, colour: string) => {
  p.strokeStyle = colour;
  p.lineWidth = wide;
  p.beginPath();
  p.arc(0, 0, r, 0, TAU);
  p.stroke();
};
const shape = (p: Pen, path: string, fill: string, line = LINE, wide = 3.5) => {
  const d = new Path2D(path);
  p.fillStyle = fill;
  p.fill(d);
  p.strokeStyle = line;
  p.lineWidth = wide;
  p.lineJoin = "round";
  p.lineCap = "round";
  p.stroke(d);
};
const stroke = (p: Pen, path: string, colour = LINE, wide = 3.5) => {
  p.strokeStyle = colour;
  p.lineWidth = wide;
  p.lineCap = "round";
  p.lineJoin = "round";
  p.stroke(new Path2D(path));
};
const times = (p: Pen, n: number, draw: (k: number) => void, from = 0) => {
  for (let k = 0; k < n; k += 1) {
    p.save();
    p.rotate(from + (k / n) * TAU);
    draw(k);
    p.restore();
  }
};
const cast = (p: Pen, inside: () => void) => {
  disc(p, 126, IRON);
  ring(p, 121, 5, "#5a5856");
  ring(p, 113, 5, "#1f1e1e");
  p.save();
  p.beginPath();
  p.arc(0, 0, 106, 0, TAU);
  p.clip();
  inside();
  p.restore();
  for (const a of [0, Math.PI]) {
    p.fillStyle = "#121111";
    p.beginPath();
    p.ellipse(Math.cos(a) * 84, Math.sin(a) * 84, 9, 6, 0, 0, TAU);
    p.fill();
  }
};
const HIGH = "#6b6866",
  LOW = "#262524";
const irons: ((p: Pen) => void)[] = [
  (p) =>
    cast(p, () => {
      disc(p, 106, LOW);
      for (let x = -5; x <= 5; x += 1)
        for (let y = -5; y <= 5; y += 1) {
          p.fillStyle = HIGH;
          p.fillRect(x * 21 - 7, y * 21 - 7, 14, 14);
        }
    }),
  (p) =>
    cast(p, () => {
      disc(p, 106, LOW);
      for (const r of [98, 80, 62, 44, 26]) ring(p, r, 8, HIGH);
      times(p, 8, () => {
        p.fillStyle = HIGH;
        p.fillRect(-3.5, 20, 7, 86);
      });
      disc(p, 14, HIGH);
    }),
  (p) =>
    cast(p, () => {
      disc(p, 106, LOW);
      for (let y = -6; y <= 6; y += 1)
        for (let x = -5; x <= 5; x += 1) {
          p.save();
          p.translate(x * 26 + (y % 2 ? 13 : 0), y * 18);
          p.rotate((x + y) % 2 ? 0.78 : -0.78);
          p.fillStyle = HIGH;
          p.fillRect(-9, -3, 18, 6);
          p.restore();
        }
    }),
  (p) =>
    cast(p, () => {
      disc(p, 106, LOW);
      times(p, 24, () => {
        p.fillStyle = HIGH;
        p.beginPath();
        p.moveTo(-4, 46);
        p.lineTo(4, 46);
        p.lineTo(9, 102);
        p.lineTo(-9, 102);
        p.fill();
      });
      times(p, 12, () => {
        p.fillStyle = HIGH;
        p.fillRect(-4, 18, 8, 18);
      });
      ring(p, 41, 5, HIGH);
      disc(p, 10, HIGH);
    }),
];
const grate = (p: Pen) => {
  p.fillStyle = IRON;
  p.fillRect(-126, -94, 252, 188);
  p.strokeStyle = "#5a5856";
  p.lineWidth = 6;
  p.strokeRect(-120, -88, 240, 176);
  p.fillStyle = "#070707";
  for (let x = -4; x <= 4; x += 1) for (const y of [-74, 8]) p.fillRect(x * 25 - 7, y, 14, 66);
};
const studs = (p: Pen) => {
  p.fillStyle = "#8a4a31";
  p.fillRect(-128, -128, 256, 256);
  p.strokeStyle = "#5d3021";
  p.lineWidth = 3;
  p.strokeRect(-126.5, -126.5, 253, 253);
  for (let x = 0; x < 9; x += 1)
    for (let y = 0; y < 9; y += 1) {
      const a = (x - 4) * 27.5,
        b = (y - 4) * 27.5;
      p.fillStyle = "#4d2719";
      p.beginPath();
      p.arc(a + 2, b + 2.5, 9, 0, TAU);
      p.fill();
      p.fillStyle = "#a9654a";
      p.beginPath();
      p.arc(a, b, 8, 0, TAU);
      p.fill();
    }
};
const painted = (p: Pen, back: string, edge: string, inside: () => void) => {
  disc(p, 126, IRON);
  ring(p, 120, 5, "#77736d");
  disc(p, 114, edge);
  times(p, 36, () => {
    p.fillStyle = CREAM;
    p.beginPath();
    p.arc(0, 106, 3.2, 0, TAU);
    p.fill();
  });
  disc(p, 98, back);
  ring(p, 98, 4, LINE);
  p.save();
  p.beginPath();
  p.arc(0, 0, 96, 0, TAU);
  p.clip();
  inside();
  p.restore();
};
const wave = (y: number, step = 32) =>
  `M-110 ${y}${Array.from({ length: 8 }, () => `q${step / 4} -9 ${step / 2} 0t${step / 2} 0`).join("")}`;
const motifs: ((p: Pen) => void)[] = [
  (p) =>
    painted(p, "#a9c7b1", "#4f7a6b", () => {
      for (const [x, y, s, red] of [
        [-44, 14, 0.78, "#d99a4e"],
        [44, 14, 0.78, "#d99a4e"],
        [0, -8, 1.08, "#c4574e"],
      ] as const) {
        p.save();
        p.translate(x, y);
        p.scale(s, s);
        stroke(p, "M0 0V110", "#3f6b4c", 8);
        shape(p, "M0 96C-34 82-40 46-34 22C-18 40-4 62 0 96Z", "#6d9a66");
        shape(p, "M0 96C34 82 40 46 34 22C18 40 4 62 0 96Z", "#6d9a66");
        shape(p, "M-30-46C-34-10-22 8 0 8C22 8 34-10 30-46L14-26L0-54L-14-26Z", red);
        stroke(p, "M-14-26C-14-10-8 0 0 6M14-26C14-10 8 0 0 6");
        p.restore();
      }
    }),
  (p) =>
    painted(p, "#5f8a72", "#345a4b", () => {
      times(
        p,
        3,
        () => {
          shape(p, "M0-8C-44-34-46-74 0-94C46-74 44-34 0-8Z", "#7fae7c");
          stroke(p, "M0-14V-84", "#4d7d56", 3);
        },
        Math.PI,
      );
      times(p, 3, () => {
        shape(p, "M0 0C-34-22-34-58 0-80C34-58 34-22 0 0Z", "#f7f3ea");
        stroke(p, "M0-10V-60", "#c9c3b3", 2.5);
      });
      times(p, 6, () => stroke(p, "M0 0V-17", "#d9a441", 5));
      disc(p, 7, "#d9a441");
    }),
  (p) =>
    painted(p, "#c9d8d6", "#4c7186", () => {
      disc(p, 0, "#fff");
      p.fillStyle = "#e2b46a";
      p.beginPath();
      p.arc(44, -46, 20, 0, TAU);
      p.fill();
      p.fillStyle = "#6f9db0";
      p.fillRect(-100, 58, 200, 60);
      for (const y of [66, 82]) stroke(p, wave(y), "#e8f0ee", 3);
      stroke(p, "M-4 34V76M14 32V76", "#8a6a45", 5);
      shape(
        p,
        "M-22-62C-30-40-2-30-16-8C-34 12-18 42 10 40C36 38 58 26 74 34C64 4 34-8 10-8C-4-14 8-38-8-60Z",
        "#7d94a6",
      );
      stroke(p, "M2 8C22 8 44 16 58 26M4 20C20 20 34 24 46 30", "#4d6477", 3);
      shape(p, "M-10-62C-14-74-30-72-32-62L-74-54L-30-54C-24-52-14-54-10-62Z", "#f2ead8");
      stroke(p, "M-26-68C-10-78 4-74 14-66", LINE, 5);
      p.fillStyle = LINE;
      p.beginPath();
      p.arc(-24, -63, 2.8, 0, TAU);
      p.fill();
    }),
  (p) =>
    painted(p, "#ecd9b0", "#b5673f", () => {
      shape(
        p,
        "M0-84L13-58L33-68L29-36L52-52L56-38L82-42L68-12L78 0L36 26L40 42L4 36L5 84H-5L-4 36L-40 42L-36 26L-78 0L-68-12L-82-42L-56-38L-52-52L-29-36L-33-68L-13-58Z",
        "#c8553d",
      );
      stroke(p, "M0 36V-56M0 26L-48-26M0 26L48-26M0 30L-50 8M0 30L50 8", "#8d3527", 3);
    }),
  (p) =>
    painted(p, "#8fb8c4", "#7a5a3c", () => {
      p.fillStyle = "#cdb99a";
      p.fillRect(-100, -100, 38, 200);
      p.fillRect(62, -100, 38, 200);
      stroke(p, "M-62-100V100M62-100V100", LINE, 4);
      for (const y of [-60, -28, 4, 36, 68]) stroke(p, `M-100 ${y}H-62M62 ${y}H100`, "#8f7c60", 3);
      for (const y of [58, 74, 90]) stroke(p, wave(y), "#e8f3f2", 3);
      for (const s of [-1, 1]) {
        p.save();
        p.scale(s, 1);
        shape(p, "M62-40L2-8V48L62 24Z", "#a8713f");
        stroke(p, "M62-20L2 10M62 2L2 30M42-29V32M22-19V40", "#6d4524", 3);
        shape(p, "M74-52L-2-12L2-4L78-42Z", "#e9dfc8");
        p.restore();
      }
      for (const y of [-78, -62]) stroke(p, wave(y), "#d9ebee", 3);
    }),
  (p) =>
    painted(p, "#7fb0b5", "#3f6d75", () => {
      for (const y of [-62, 62]) stroke(p, wave(y), "#d8ecec", 3.5);
      p.rotate(-0.22);
      shape(p, "M54 0L88-26C82-8 82 8 88 26Z", "#b9834f");
      shape(p, "M-16-28L8-48L22-24Z", "#b9834f");
      shape(p, "M-6 26L8 44L20 22Z", "#c9764c");
      shape(p, "M-82 2C-60-34 14-40 62-4V4C14 36-56 36-82 2Z", "#c79a62");
      shape(p, "M-80 4C-54 14 10 18 60 4C14 36-56 36-80 4Z", "#f0dfbd", LINE, 2);
      stroke(p, "M-48-20C-38-8-38 10-48 22");
      p.fillStyle = LINE;
      p.beginPath();
      p.arc(-62, -5, 4, 0, TAU);
      p.fill();
      for (const [x, y] of [
        [-28, -14],
        [-10, -18],
        [8, -14],
        [26, -10],
        [-18, -4],
        [2, -5],
        [20, -2],
        [38, -4],
      ]) {
        p.fillStyle = "#7d4a2d";
        p.beginPath();
        p.arc(x, y, 3.2, 0, TAU);
        p.fill();
      }
    }),
];
export const art = <C extends HTMLCanvasElement | OffscreenCanvas>(board: C): C => {
  board.width = SIZE * ACROSS;
  board.height = SIZE * DOWN;
  const p = board.getContext("2d") as Pen;
  [...irons, grate, ...motifs, studs].forEach((draw, k) => {
    p.save();
    p.translate(((k % ACROSS) + 0.5) * SIZE, (Math.floor(k / ACROSS) + 0.5) * SIZE);
    draw(p);
    p.restore();
  });
  return board;
};
