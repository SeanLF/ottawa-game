import "./cover";
import { TITLE } from "./saves";
import { arrive } from "./shell/move";

if (await arrive()) await (sessionStorage.getItem(TITLE) ? import("./title") : import("./chrome/start"));
