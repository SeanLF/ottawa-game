import "./face/page/words.ts";
import "./face/loading-cover/index.ts";
import "./face/chrome/ease.ts";
import { handheld } from "./base/detail/settings.ts";
import { wakes } from "./base/sound/ear.ts";
import { arrive } from "./face/shell/move.ts";
import { TITLE } from "./play/saves/index.ts";

if (handheld) wakes(() => undefined);

if (await arrive())
  await (sessionStorage.getItem(TITLE) ? import("./face/page/title.tsx") : import("./face/chrome/start.ts"));
