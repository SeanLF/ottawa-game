import { test } from "node:test";
import { inTime } from "./balance.ts";

test("with two or three leaves a driver who takes every second corner at speed loses them in the time that `balance` gives", () => {
  inTime(2);
  inTime(3);
});
