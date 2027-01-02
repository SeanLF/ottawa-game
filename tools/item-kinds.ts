import { readFileSync } from "node:fs";
import { itemKinds } from "../src/base/design/item-kind.ts";

itemKinds.parse(JSON.parse(readFileSync(0, "utf8")));
