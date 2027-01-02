import type * as THREE from "three";
import { live } from "./live";
import { settle } from "./tables";
import type { Block } from "../../place/city/block";
import { buildings } from "./buildings";
import { reporter } from "./faults";
import { things } from "./things";
import { PUBLIC } from "../../base/core/ways.ts";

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
