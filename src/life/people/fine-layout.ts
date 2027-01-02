import rules from "./fine.json" with { type: "json" };

export const WIDE = 1024,
  MOVES = Object.keys(rules.moves),
  EACH = MOVES.length * 2;
