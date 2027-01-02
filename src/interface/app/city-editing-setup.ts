import type * as THREE from "three";
import { PUBLIC } from "../../base/core/public-paths.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import { buildings } from "./building-lookup.ts";
import { reporter } from "./fault-reports.ts";
import { live } from "./live-city-updates.ts";
import { things } from "./placed-objects.ts";
import { settle } from "./tuning-tables.ts";

export const shell = (scene: THREE.Scene, blocks: Map<string, Block>) => {
  const put = things(scene),
    books = buildings(blocks);
  live.on((now, old) => {
    if (now.tune !== old.tune) settle(now.tune);
  });
  live.follow();
  if (!PUBLIC && !navigator.webdriver) {
    const report = reporter(live.send, live.get);
    addEventListener("error", ({ error, message, filename, lineno, colno }) => {
      if (error || filename.startsWith(location.origin)) report(error ?? message, `${filename}:${lineno}:${colno}`);
    });
    addEventListener("unhandledrejection", ({ reason }) => {
      report(reason);
    });
  }
  return { ...put, gone: books.gone, books };
};
