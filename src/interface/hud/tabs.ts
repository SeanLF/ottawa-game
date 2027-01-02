import type { Tab } from "../../base/contracts/tabs.ts";

export const NAMES: Record<Tab, { says: string; symbol: string }> = {
  game: { says: "Game", symbol: "play.fill" },
  you: { says: "Character", symbol: "person.fill" },
  things: { says: "Inventory", symbol: "backpack.fill" },
  skills: { says: "Skills", symbol: "chart.bar.fill" },
  words: { says: "Messages", symbol: "bubble.left.fill" },
  feats: { says: "Achievements", symbol: "trophy.fill" },
  music: { says: "Music", symbol: "music.note" },
  city: { says: "World", symbol: "sun.max.fill" },
  ease: { says: "Comfort", symbol: "textformat.size" },
  help: { says: "Controls", symbol: "gamecontroller.fill" },
};
