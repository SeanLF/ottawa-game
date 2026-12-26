import "../contracts/watch";
import { mount } from "../chrome";
import { cover } from "../cover";
import { show } from "./view";

mount();
import("../main").catch((e: unknown) => { console.error("no city", e); show("broken", true); cover.broken(); });
