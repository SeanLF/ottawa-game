import { chance } from "./lots.js";

export const BOARDS = [
  ["#1f3a34", "#e2cf96"],
  ["#d8cba9", "#3a2420"],
  ["#7c2c22", "#f0e2c0"],
  ["#22364c", "#e8dcc0"],
  ["#c99a35", "#2a211a"],
  ["#2a2a2c", "#d9b968"],
  ["#8fa893", "#23302a"],
  ["#e3dccb", "#8c2f22"],
  ["#5b2f45", "#f0d9c4"],
  ["#c2603a", "#fbeed2"],
  ["#4f7d86", "#f3ead2"],
  ["#e0d2a2", "#1f4a44"],
  ["#3f5a2c", "#efe3b8"],
  ["#d9a7a0", "#4a1f28"],
  ["#6a4a30", "#f1ddb0"],
  ["#cdd3cf", "#24425c"],
];
const PAINTS = [
  "#7a2a24",
  "#2f5a49",
  "#34536f",
  "#22282c",
  "#1f5a5c",
  "#34383c",
  "#e0d9c8",
  "#d3c7a8",
  "#4d3342",
  "#5d7f93",
];
const [KINDS, FACES_SALT, TONE] = [960, 970, 980];
export const toneOf = (seed) => Math.floor(chance(seed, TONE) * BOARDS.length);
const paintAt = (tone, rank) => (tone + rank * 3) % PAINTS.length;
export const paintOf = (b, rank) => (rank ? PAINTS[paintAt(toneOf(b.seed), rank)] : b.colours.door);
