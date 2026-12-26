/** The movements of a festival, as moves.mjs draws them: so many pictures, so many a second, and to how many beats of the music they fit once round. A take is a recorded one. */
export const MOVES = {
  "looks-up": { frames: 40, fps: 6 },
  "points-up": { frames: 30, fps: 8 },
  waves: { frames: 14, fps: 14 },
  sways: { frames: 24, fps: 20, beats: 2 },
  dances: { frames: 30, fps: 15, beats: 4, take: "dance-arm-pump" },
  grooves: { frames: 38, fps: 15, beats: 5, take: "dance-reach-hip" },
} as const satisfies Record<string, { frames: number; fps: number; beats?: number; take?: string }>;
export type Move = keyof typeof MOVES;
