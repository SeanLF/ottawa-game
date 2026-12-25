import "./cover";
import { arrive } from "./shell/move";

if (await arrive()) await import("./chrome/start");
