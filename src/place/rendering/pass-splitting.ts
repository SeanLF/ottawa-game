import { z } from "zod";
import raw from "./pass-splitting.json" with { type: "json" };

const { corners: MOST } = z.strictObject({ corners: z.int().positive() }).parse(raw);
type Index = [buffer: GPUBuffer, format: GPUIndexFormat, offset?: number, size?: number];
type Box = [x: number, y: number, width: number, height: number];

export const again = (how: GPURenderPassDescriptor): GPURenderPassDescriptor | null => {
  const colours = [...how.colorAttachments],
    deep = how.depthStencilAttachment;
  if (how.occlusionQuerySet || how.timestampWrites) return null;
  if (colours.some((one) => one && (one.storeOp !== "store" || one.resolveTarget))) return null;
  if (!deep || deep.depthStoreOp !== "store" || (deep.stencilStoreOp && deep.stencilStoreOp !== "store")) return null;
  return {
    label: how.label,
    colorAttachments: colours.map((one) => one && { ...one, loadOp: "load" }),
    depthStencilAttachment: { ...deep, depthLoadOp: "load", ...(deep.stencilLoadOp && { stencilLoadOp: "load" }) },
  };
};
class Portions implements GPURenderPassEncoder {
  label = "";
  private now: GPURenderPassEncoder;
  private readonly begin: () => GPURenderPassEncoder;
  private readonly most: number;
  private corners = 0;
  private pipeline: GPURenderPipeline | null = null;
  private readonly groups: (GPUBindGroup | null)[] = [];
  private readonly lists: (GPUBuffer | null)[] = [];
  private index: Index | null = null;
  private view: [...Box, near: number, far: number] | null = null;
  private scissor: Box | null = null;
  private stencil: number | null = null;
  private blend: GPUColorDict | number[] | null = null;

  constructor(now: GPURenderPassEncoder, begin: () => GPURenderPassEncoder, most: number) {
    this.now = now;
    this.begin = begin;
    this.most = most;
  }
  setPipeline(pipeline: GPURenderPipeline): void {
    this.pipeline = pipeline;
    this.now.setPipeline(pipeline);
  }
  setBindGroup(slot: number, group: GPUBindGroup | null): void {
    this.groups[slot] = group;
    this.now.setBindGroup(slot, group);
  }
  setVertexBuffer(slot: number, list: GPUBuffer | null): void {
    this.lists[slot] = list;
    this.now.setVertexBuffer(slot, list);
  }
  setIndexBuffer(...index: Index): void {
    this.index = index;
    this.now.setIndexBuffer(...index);
  }
  setViewport(...view: [...Box, near: number, far: number]): void {
    this.view = view;
    this.now.setViewport(...view);
  }
  setScissorRect(...box: Box): void {
    this.scissor = box;
    this.now.setScissorRect(...box);
  }
  setStencilReference(value: number): void {
    this.stencil = value;
    this.now.setStencilReference(value);
  }
  setBlendConstant(colour: GPUColorDict | Iterable<number>): void {
    this.blend = "r" in colour ? { ...colour } : [...colour];
    this.now.setBlendConstant(this.blend);
  }
  draw(count: number, many = 1, first = 0, from = 0): void {
    this.room(count * many);
    this.now.draw(count, many, first, from);
  }
  drawIndexed(count: number, many = 1, first = 0, base = 0, from = 0): void {
    this.room(count * many);
    this.now.drawIndexed(count, many, first, base, from);
  }
  drawIndirect(list: GPUBuffer, at: number): void {
    this.now.drawIndirect(list, at);
  }
  drawIndexedIndirect(list: GPUBuffer, at: number): void {
    this.now.drawIndexedIndirect(list, at);
  }
  executeBundles(bundles: Iterable<GPURenderBundle>): void {
    this.now.executeBundles(bundles);
  }
  beginOcclusionQuery(index: number): void {
    this.now.beginOcclusionQuery(index);
  }
  endOcclusionQuery(): void {
    this.now.endOcclusionQuery();
  }
  insertDebugMarker(): void {}
  pushDebugGroup(): void {}
  popDebugGroup(): void {}
  end(): void {
    this.now.end();
  }
  private room(count: number): void {
    if (this.corners && this.corners + count > this.most) {
      this.now.end();
      this.now = this.begin();
      this.corners = 0;
      this.restore();
    }
    this.corners += count;
  }
  private restore(): void {
    const { now, pipeline, index, view, scissor, stencil, blend } = this;
    if (view) now.setViewport(...view);
    if (scissor) now.setScissorRect(...scissor);
    if (stencil !== null) now.setStencilReference(stencil);
    if (blend) now.setBlendConstant(blend);
    if (pipeline) now.setPipeline(pipeline);
    for (const [slot, group] of this.groups.entries()) if (group) now.setBindGroup(slot, group);
    for (const [slot, list] of this.lists.entries()) if (list) now.setVertexBuffer(slot, list);
    if (index) now.setIndexBuffer(...index);
  }
}
interface Maker {
  createCommandEncoder: (how?: GPUCommandEncoderDescriptor) => Pick<GPUCommandEncoder, "beginRenderPass">;
}
export const inPortions = (device: Maker, most = MOST): void => {
  const make = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (how) => {
    const encoder = make(how),
      begin = encoder.beginRenderPass.bind(encoder);
    encoder.beginRenderPass = (pass) => {
      const next = again(pass),
        first = begin(pass);
      return next ? new Portions(first, () => begin(next), most) : first;
    };
    return encoder;
  };
};
