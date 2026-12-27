import type { Link } from "./tabs.ts";

export interface News {
  title: string;
  did?: string;
  line?: string;
  symbol?: string;
  least?: number;
  rings?: boolean;
  feat?: string;
  reward?: string;
  level?: number;
  stays?: number;
  to?: Link;
  renews?: boolean;
}

export interface Delivery {
  title: string;
  description?: string;
  data: News;
  timeout: number;
  onClose: () => void;
}
