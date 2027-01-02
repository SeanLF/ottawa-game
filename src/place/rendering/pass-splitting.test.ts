import assert from "node:assert/strict";
import { test } from "node:test";
import { again, inPortions } from "./pass-splitting.ts";

const view = {} as GPUTextureView,
  colour = { view, loadOp: "clear", storeOp: "store" } as const,
  depth = { view, depthLoadOp: "clear", depthStoreOp: "store" } as const,
  city: GPURenderPassDescriptor = { colorAttachments: [colour, colour], depthStencilAttachment: depth };
const list = (label: string): GPUBuffer => ({
    label,
    mapState: "unmapped",
    size: 0,
    usage: 0,
    destroy: () => {},
    getMappedRange: () => new ArrayBuffer(0),
    mapAsync: () => Promise.resolve(),
    unmap: () => {},
  }),
  labelled = (one: unknown): unknown => (one instanceof Object && "label" in one ? one.label : one);
const told = (how: GPURenderPassDescriptor, most: number) => {
  const log: string[] = [];
  let passes = 0;
  const beginRenderPass = (one: GPURenderPassDescriptor): GPURenderPassEncoder => {
    passes += 1;
    const own = passes;
    log.push(`${own} ${[...one.colorAttachments][0]?.loadOp} ${one.depthStencilAttachment?.depthLoadOp}`);
    return new Proxy({} as GPURenderPassEncoder, {
      get:
        (_, name) =>
        (...args: unknown[]) =>
          log.push([own, String(name), ...args.map(labelled)].join(" ")),
    });
  };
  const device: Parameters<typeof inPortions>[0] = { createCommandEncoder: () => ({ beginRenderPass }) };
  inPortions(device, most);
  return { log, pass: device.createCommandEncoder().beginRenderPass(how) };
};

test("a pass with more corners than the chip should store at once goes on in a second one over the same picture", () => {
  const { log, pass } = told(city, 100);
  pass.setViewport(0, 0, 4, 4, 0, 1);
  pass.setPipeline({ label: "wall", getBindGroupLayout: () => ({ label: "" }) });
  pass.setBindGroup(0, { label: "eye" });
  pass.setBindGroup(1, { label: "brick" });
  pass.setVertexBuffer(0, list("old"));
  pass.setVertexBuffer(0, list("new"));
  pass.drawIndexed(30, 2);
  pass.draw(60);
  pass.end();
  assert.deepEqual(log.slice(0, 1), ["1 clear clear"]);
  assert.deepEqual(log.slice(log.indexOf("1 drawIndexed 30 2 0 0 0")), [
    "1 drawIndexed 30 2 0 0 0",
    "1 end",
    "2 load load",
    "2 setViewport 0 0 4 4 0 1",
    "2 setPipeline wall",
    "2 setBindGroup 0 eye",
    "2 setBindGroup 1 brick",
    "2 setVertexBuffer 0 new",
    "2 draw 60 1 0 0",
    "2 end",
  ]);
});
test("a pass that fits stays whole, and a draw that is too large by itself leaves no empty pass before it", () => {
  const small = told(city, 100);
  small.pass.draw(50);
  small.pass.draw(50);
  small.pass.end();
  assert.deepEqual(small.log, ["1 clear clear", "1 draw 50 1 0 0", "1 draw 50 1 0 0", "1 end"]);
  const large = told(city, 100);
  large.pass.draw(500);
  large.pass.end();
  assert.deepEqual(large.log, ["1 clear clear", "1 draw 500 1 0 0", "1 end"]);
});
test("a picture that is not kept after its pass is never cut", () => {
  assert.equal(again({ colorAttachments: [{ ...colour, storeOp: "discard" }], depthStencilAttachment: depth }), null);
  assert.equal(again({ colorAttachments: [{ ...colour, resolveTarget: view }], depthStencilAttachment: depth }), null);
  assert.equal(
    again({ colorAttachments: [colour], depthStencilAttachment: { ...depth, depthStoreOp: "discard" } }),
    null,
  );
  assert.equal(again({ ...city, occlusionQuerySet: {} as GPUQuerySet }), null);
});
