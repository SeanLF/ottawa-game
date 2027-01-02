import "./face/page/words.ts";
import "./face/loading-cover";
import "./face/chrome/ease.ts";
import { handheld } from "./base/detail/settings";
import { TITLE } from "./play/saves";
import { arrive } from "./face/shell/move";
import { wakes } from "./base/sound/ear";

if (handheld) wakes(() => undefined);

if (await arrive()) await (sessionStorage.getItem(TITLE) ? import("./face/page/title") : import("./face/chrome/start"));
