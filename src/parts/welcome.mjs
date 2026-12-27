/** Parliament Visitor Welcome Centre (2019), IBI Group / Moriyama & Teshima.
 * Sources (look only; no image textures):
 * https://www.canada.ca/en/public-services-procurement/services/infrastructure-buildings/parliamentary-precinct/projects-in-parliamentary-precinct/west-block-project.html
 * https://library-biblio.parl.ca/sites/Visit/default/en_CA/HOC
 * https://media.arcadis.com/en-gb/projects/north-america/canada/visitor-welcome-centre
 * https://commons.wikimedia.org/wiki/File:Canadian_Parliament_Visitor_Welcome_Centre_on_a_rainy_day.jpg
 * RandomKatze, CC0, 1280 px reference. Sean's post-opening air photo vplan.jpg
 * and game vwc.png supply measured lines and levels, about 1 m accuracy.
 * Door line on the final west-wall segment is Sean's guess, not a survey.
 * Arch proportions, steps, ramp interpolation and lighting intensity are estimates.
 * No construction site, heraldry, flag or photographic texture is reproduced.
 */
import { ShapeUtils, Vector2 } from "three";
import { inside } from "./shape.mjs";
import { frameOf, pen } from "./classic.mjs";
import { standing } from "./standing.mjs";
import { letters } from "./extras.mjs";
import { word } from "./word.mjs";
const WEST = [
  [-335.9, 359.7, 82.1],
  [-324.1, 369.7, 84.4],
  [-316.8, 378.4, 86.4],
  [-306.8, 387, 86.5],
];
const EAST = [
  [-296.8, 393.4, 86.3],
  [-292.3, 384.3, 84.5],
  [-285.9, 373.4, 83.4],
  [-277.3, 356.5, 82.5],
];
export const floor = (x, y) =>
  y < 364 ? 82.5 - (Math.max(0, y - 348) * 0.5) / 16 : Math.max(81.15, 82 - ((y - 364) * 0.85) / 6);
const rect = (a, b, half) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = [((b[1] - a[1]) / l) * half, ((a[0] - b[0]) / l) * half];
  return [
    [a[0] + n[0], a[1] + n[1]],
    [b[0] + n[0], b[1] + n[1]],
    [b[0] - n[0], b[1] - n[1]],
    [a[0] - n[0], a[1] - n[1]],
  ];
};
const arc = Array.from({ length: 17 }, (_, k) => {
  const t = (k / 16) * Math.PI;
  return [-305 + 2 * Math.cos(t), 389.7 + 2 * Math.sin(t), 86.5];
});
const JOIN = [WEST.at(-1), ...arc.slice().reverse(), EAST[0]];
const lines = [WEST, JOIN, EAST];
export const WALLS = lines.flatMap((line) => line.slice(1).map((b, k) => rect(line[k], b, 0.85)));
const A = WEST[2],
  B = WEST[3],
  L = Math.hypot(B[0] - A[0], B[1] - A[1]),
  way = [(B[0] - A[0]) / L, (B[1] - A[1]) / L],
  normal = [way[1], -way[0]];
const at = (u, out, z) => [A[0] + way[0] * u + normal[0] * out, A[1] + way[1] * u + normal[1] * out, z];
export const DOORS = [
  { position: at(3.2, 0.9, 81), facing: (Math.atan2(normal[1], normal[0]) * 180) / Math.PI, width: 4.4, floor: 81 },
  { position: at(9.1, 0.9, 81), facing: (Math.atan2(normal[1], normal[0]) * 180) / Math.PI, width: 3.1, floor: 81 },
];
WALLS.push(
  ...DOORS.map(({ position, width }) =>
    rect(
      [position[0] - (way[0] * width) / 2, position[1] - (way[1] * width) / 2],
      [position[0] + (way[0] * width) / 2, position[1] + (way[1] * width) / 2],
      0.12,
    ),
  ),
);
const court = [
  [-323.6, 367.9],
  ...WEST.slice(1).map((p) => p.slice(0, 2)),
  ...JOIN.map((p) => p.slice(0, 2)),
  ...EAST.slice(1).map((p) => p.slice(0, 2)),
  [-290.5, 348.8],
  [-300.5, 366.1],
  [-300.5, 367],
  [-308.6, 364.3],
];
const grid = {
  x: -338,
  y: 346,
  n: 33,
  z: Array.from({ length: 33 * 33 }, (_, k) => floor(-338 + (k % 33) * 2, 346 + Math.floor(k / 33) * 2)),
};
export const DECKS = [];
export const FREE = Array.from({ length: 17 }, (_, i) =>
  Array.from({ length: 24 }, (_, j) => [-337 + i * 4, 348 + j * 2, 2.7]),
)
  .flat()
  .filter(([x, y]) => inside(court, x, y));
export const welcome = (s, x, y, fine) => {
  const d = pen(s, frameOf(0, [0, 0])),
    stone = [0.46, 0.44, 0.37],
    trim = [0.59, 0.57, 0.5],
    bronze = [0.11, 0.09, 0.055];

  for (const line of lines)
    line.slice(1).forEach((b, k) => {
      const a = line[k],
        door = line === WEST && k === 2;
      if (!door)
        standing(
          d,
          a,
          b,
          0.85,
          [
            [0, a[2]],
            [Math.hypot(b[0] - a[0], b[1] - a[1]), b[2]],
          ],
          { foot: 79.7, look: "masonry:3", tone: stone },
        );
      s.bar([a[0], a[1], a[2]], [b[0], b[1], b[2]], 2.1, "granite", [0, 0, 1], 0.28, trim);
    });
  // Two shallow segmental arches, extrados filled to the coping; glazed doors stay closed.
  const openings = [
    [1, 5.4],
    [7.55, 10.65],
  ];
  let start = 0;
  for (const [u, v] of [...openings, [L, L]]) {
    if (u > start)
      standing(
        d,
        at(start, 0, 0),
        at(u, 0, 0),
        0.85,
        [
          [0, 86.4],
          [u - start, 86.5],
        ],
        { foot: 79.7, look: "masonry:3", tone: stone },
      );
    start = v;
  }
  for (const [u, v] of openings) {
    const count = fine ? 24 : 8;
    for (let k = 0; k < count; k++) {
      const p = u + ((v - u) * k) / count,
        q = u + ((v - u) * (k + 1)) / count,
        head = (t) => 83.55 + 0.65 * Math.sqrt(Math.max(0, 1 - ((t - (u + v) / 2) / ((v - u) / 2)) ** 2));
      standing(
        d,
        at(p, 0, 0),
        at(q, 0, 0),
        0.85,
        [
          [0, 86.5],
          [q - p, 86.5],
        ],
        { foot: Math.max(head(p), head(q)), look: "masonry:3", tone: stone },
      );
      s.bar(at(p, 0.91, head(p)), at(q, 0.91, head(q)), 0.34, "granite", [0, 0, 1], 0.24, trim);
    }
    // Recessed lit vestibule, with clear glazing and a bright back wall.
    d.face(
      [at(u, -1.8, 81), at(v, -1.8, 81), at(v, -1.8, 84.5), at(u, -1.8, 84.5)],
      normal,
      "welcome-light",
      [0.7, 0.56, 0.34],
      [
        [0, 0, v - u, 3.2],
        [v - u, 0, v - u, 3.2],
        [v - u, 3.2, v - u, 3.2],
        [0, 3.2, v - u, 3.2],
      ],
    );
    d.face(
      [at(u, 0.89, 81), at(v, 0.89, 81), at(v, -1.8, 81), at(u, -1.8, 81)],
      [0, 0, 1],
      "concrete",
      [0.65, 0.63, 0.57],
    );
    d.face(
      [at(u, -1.8, 84.35), at(v, -1.8, 84.35), at(v, 0.89, 84.35), at(u, 0.89, 84.35)],
      [0, 0, -1],
      "welcome-light",
      [0.85, 0.65, 0.38],
      [
        [0, 0, v - u, 1.6],
        [v - u, 0, v - u, 1.6],
        [v - u, 1.6, v - u, 1.6],
        [0, 1.6, v - u, 1.6],
      ],
    );
    for (const [edge, sign] of [
      [u, 1],
      [v, -1],
    ])
      d.face(
        [at(edge, 0.89, 81), at(edge, -1.8, 81), at(edge, -1.8, 84.5), at(edge, 0.89, 84.5)],
        [way[0] * sign, way[1] * sign, 0],
        "plaster",
        [0.54, 0.52, 0.46],
      );
    s.put(
      "glass",
      [at(u, 0.89, 81), at(v, 0.89, 81), at(v, 0.89, 83.55), at(u, 0.89, 83.55)],
      [...normal, 0],
      [
        [0, 0, 4, 3],
        [4, 0, 4, 3],
        [4, 3, 4, 3],
        [0, 3, 4, 3],
      ],
      3,
    );

    for (let p = u; p <= v + 0.01; p += (v - u) / 4)
      s.bar(at(p, 0.96, 81.15), at(p, 0.96, 83.55), 0.065, "bronze", [0, 0, 1], 0.065, bronze);
    s.bar(at(u, 0.97, 83.45), at(v, 0.97, 83.45), 0.1, "bronze", [0, 0, 1], 0.1, bronze);
  }
  // Unadorned round bastion with stone bands, no crest.
  d.turned(
    [-305, 389.7],
    [
      [2, 80],
      [2, 86.4],
      [2.2, 86.4],
      [2.2, 86.7],
      [1.9, 86.7],
      [1.9, 87.05],
      [0, 87.05],
    ],
    fine ? 40 : 12,
    "masonry:3",
    stone,
  );
  // The accessible south-east approach and adjacent low stone wall.
  const ramp = [
    [-300.5, 366.1, 82],
    [-290.5, 348.8, 82.5],
    [-283.8, 352.6, 82.5],
    [-294, 370, 81.2],
  ];

  standing(
    d,
    [-300.5, 366.1],
    [-290.5, 348.8],
    0.45,
    [
      [0, 82.6],
      [20, 83.1],
    ],
    { foot: 80, look: "masonry:3", tone: stone },
  );
  for (let k = 0; k < 6; k++) {
    const p = [-326 + k * 0.6, 367 + k * 0.52, 82.5 - k * 0.22];
    s.bar(p, [p[0] + 3.4, p[1] - 3.9, p[2]], 0.64, "granite", [0, 0, 1], 0.22, trim);
  }
  if (fine)
    for (const [text, z] of [
      ["Visitor Welcome Centre", 85.6],
      ["Centre d'accueil des visiteurs", 85.22],
    ])
      letters(
        s,
        { at: at(6.4, 1, 0).slice(0, 2), face: DOORS[0].facing, from: z, out: 0.025, look: "bronze", tone: bronze },
        word(text, 0.2),
        false,
      );
  // Recessed warm glazing uses the established night-emissive pane look.
  for (const u of [0.6, 6.4, 11.2])
    d.face(
      [at(u - 0.12, 0.94, 82.4), at(u + 0.12, 0.94, 82.4), at(u + 0.12, 0.94, 83.2), at(u - 0.12, 0.94, 83.2)],
      normal,
      "pane:1",
      [0.8, 0.63, 0.34],
      [
        [0, 0, 0.24, 0.8],
        [0.24, 0, 0.24, 0.8],
        [0.24, 0.8, 0.24, 0.8],
        [0, 0.8, 0.24, 0.8],
      ],
    );
};
