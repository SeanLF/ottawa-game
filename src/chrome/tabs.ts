/** The tabs of the menu. */
export const TABS = ["game", "you", "things", "skills", "words", "feats", "music", "city", "ease", "help"] as const;
export type Tab = (typeof TABS)[number];
/** A place in the menu: a tab, and what to stand on there. */
export interface Link { tab: Tab; id?: string }
