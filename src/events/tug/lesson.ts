/** How somebody holds a rope and how he leans into it, with the rope at his left or at his right. */
export const PULLS = {
  lesson: "tug-1",
  acts: {
    "tug-hold-l": { frames: 20, fps: 8 },
    "tug-hold-r": { frames: 20, fps: 8 },
    "tug-pull-l": { frames: 28, fps: 16 },
    "tug-pull-r": { frames: 28, fps: 16 },
  },
} as const;
