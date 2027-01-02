import assert from "node:assert/strict";
import { test } from "node:test";
import { goneFrom } from "./device-loss.ts";

const deviceOf = () => {
    let ends = (_: { reason: string; message: string }): void => {};
    const lost = new Promise((done) => {
      ends = done;
    });
    return {
      device: { lost, destroy: () => ends({ reason: "destroyed", message: "" }) } as unknown as GPUDevice,
      dies: (reason: string, message = "") => ends({ reason, message }),
    };
  },
  soon = () => new Promise((done) => setTimeout(() => done("silent"), 20));

test("a device that Safari calls destroyed is gone when we did not destroy it", async () => {
  const { device, dies } = deviceOf(),
    gone = goneFrom(device);
  dies("destroyed");
  assert.equal(await Promise.race([gone, soon()]), "destroyed");
});
test("a device lost for another reason gives its message", async () => {
  const { device, dies } = deviceOf(),
    gone = goneFrom(device);
  dies("unknown", "out of memory");
  assert.equal(await Promise.race([gone, soon()]), "out of memory");
});
test("a device we destroyed ourselves is not gone", async () => {
  const { device } = deviceOf(),
    gone = goneFrom(device);
  device.destroy();
  assert.equal(await Promise.race([gone, soon()]), "silent");
});
