import type * as THREE from "three";
import { PUBLIC } from "../../base/core/ways.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import { buildings } from "./buildings.ts";
import { reporter } from "./faults.ts";
import { live } from "./live.ts";
import { settle } from "./tables.ts";
import { things } from "./things.ts";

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
