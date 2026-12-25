import assert from "node:assert/strict";
import { test } from "node:test";
import { shortest } from "./swing.ts";

test("from the last slice to the first the light goes on over the top and not all the way back", () => { assert.deepEqual([shortest(315, 0), shortest(0, 315), shortest(-45, 45), shortest(720, 90)], [45, -45, 90, 90]); });
