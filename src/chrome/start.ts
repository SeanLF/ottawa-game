import "../contracts/watch";
import { mount } from "../chrome";
import { show } from "./view";

mount();
import("../main").catch((e: unknown) => { console.error("no city", e); show("broken", true); });
