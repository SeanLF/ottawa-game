import { readFileSync } from "node:fs";
import { itemKinds } from "../src/design/item-kind.ts";

itemKinds.parse(JSON.parse(readFileSync(0, "utf8")));
