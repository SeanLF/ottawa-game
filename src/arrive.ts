import "./page/words.ts";
import "./cover";
import "./chrome/ease.ts";
import { handheld } from "./detail/settings";
import { TITLE } from "./saves";
import { arrive } from "./shell/move";
import { wakes } from "./sound/ear";

if (handheld) wakes(() => undefined);

if (await arrive()) await (sessionStorage.getItem(TITLE) ? import("./page/title") : import("./chrome/start"));
