import "./interface/browser-page/french-setup.ts";
import "./interface/loading-screen/index.ts";
import "./interface/hud/accessibility.ts";
import { handheld } from "./base/quality/settings.ts";
import { wakes } from "./base/sound/audio-context.ts";
import { arrive } from "./interface/app/address-move.ts";
import { TITLE } from "./play/saves/index.ts";

if (handheld) wakes(() => undefined);

if (await arrive())
  await (sessionStorage.getItem(TITLE)
    ? import("./interface/browser-page/title-screen.tsx")
    : import("./interface/hud/start.ts"));
