export const TABS = ["game", "you", "things", "skills", "words", "feats", "music", "city", "ease", "help"] as const;
export type Tab = (typeof TABS)[number];
export interface Link {
  tab: Tab;
  id?: string;
}
