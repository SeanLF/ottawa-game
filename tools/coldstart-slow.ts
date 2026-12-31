export const SLOW = `(({ build, sample }) => {
  const log = (window.__cold = { made: [], beats: [], looks: [], shares: [], drawn: [], shown: [], open: 0 }),
    now = () => performance.now(),
    code = new WeakMap(),
    of = new WeakMap(),
    held = new WeakMap(),
    used = new WeakMap(),
    module = GPUDevice.prototype.createShaderModule,
    later = GPUDevice.prototype.createRenderPipelineAsync,
    atOnce = GPUDevice.prototype.createRenderPipeline;
  let free = 0;
  GPUDevice.prototype.createShaderModule = function (how) {
    const made = module.call(this, how);
    code.set(made, how.code);
    return made;
  };
  const note = (kind, how) => {
    const { vertex, fragment, primitive, depthStencil, multisample, label } = how,
      key = JSON.stringify([code.get(vertex.module), code.get(fragment?.module), vertex.buffers, fragment?.targets, primitive, depthStencil, multisample]),
      one = { at: now(), kind, label: label ?? "", key, done: 0, id: log.made.length };
    log.made.push(one);
    return one;
  };
  GPUDevice.prototype.createRenderPipelineAsync = function (how) {
    const one = note("async", how),
      real = later.call(this, how);
    free = Math.max(now(), free) + build;
    const wait = new Promise((done) => setTimeout(done, free - now()));
    return Promise.all([real, wait]).then(([pipeline]) => {
      one.done = now();
      of.set(pipeline, one.id);
      return pipeline;
    });
  };
  GPUDevice.prototype.createRenderPipeline = function (how) {
    const one = note("sync", how),
      pipeline = atOnce.call(this, how),
      until = now() + build;
    while (now() < until);
    one.done = now();
    of.set(pipeline, one.id);
    return pipeline;
  };
  const add = (encoder, ids) => {
    const all = held.get(encoder) ?? new Set();
    held.set(encoder, all);
    for (const id of ids) all.add(id);
  };
  for (const C of [GPURenderPassEncoder, GPURenderBundleEncoder]) {
    const set = C.prototype.setPipeline;
    C.prototype.setPipeline = function (pipeline) {
      const id = of.get(pipeline);
      if (id !== undefined) add(this, [id]);
      return set.call(this, pipeline);
    };
  }
  const finish = GPURenderBundleEncoder.prototype.finish,
    execute = GPURenderPassEncoder.prototype.executeBundles,
    end = GPURenderPassEncoder.prototype.end;
  GPURenderBundleEncoder.prototype.finish = function (...how) {
    const bundle = finish.apply(this, how);
    used.set(bundle, held.get(this) ?? new Set());
    return bundle;
  };
  GPURenderPassEncoder.prototype.executeBundles = function (bundles) {
    const all = [...bundles];
    for (const bundle of all) add(this, used.get(bundle) ?? []);
    return execute.call(this, all);
  };
  const seen = new Set();
  GPURenderPassEncoder.prototype.end = function () {
    if (log.open && now() - log.open < 1000)
      for (const id of held.get(this) ?? []) if (!seen.has(id)) log.shown.push((seen.add(id), id));
    return end.call(this);
  };
  const current = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    if (log.drawn.at(-1) !== Math.round(now())) log.drawn.push(Math.round(now()));
    return current.call(this);
  };
  const channel = new MessageChannel();
  let beat = now();
  channel.port1.onmessage = () => {
    const at = now();
    if (at - beat > 50) log.beats.push([beat, at - beat]);
    beat = at;
    setTimeout(() => channel.port2.postMessage(0), 8);
  };
  channel.port2.postMessage(0);
  const small = Object.assign(document.createElement("canvas"), { width: 32, height: 16 }),
    pen = small.getContext("2d", { willReadFrequently: true });
  let looked = 0;
  const look = () => {
    requestAnimationFrame(look);
    if (!log.open && document.documentElement.dataset.open !== undefined) log.open = now();
    if (now() - looked < sample) return;
    looked = now();
    if (!log.open) {
      const bar = document.querySelector('[style*="--share"]');
      if (bar) log.shares.push([now(), Number(bar.style.getPropertyValue("--share"))]);
      return;
    }
    const view = document.querySelector("canvas");
    pen.drawImage(view, 0, 0, 32, 16);
    const { data } = pen.getImageData(0, 0, 32, 16),
      bins = new Map();
    let brightest = 0;
    for (let i = 0; i < data.length; i += 4) {
      brightest = Math.max(brightest, (data[i] + data[i + 1] + data[i + 2]) / 3);
      const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
      bins.set(key, (bins.get(key) ?? 0) + 1);
    }
    log.looks.push({ at: now(), brightest, plain: Math.max(...bins.values()) / 512 });
  };
  requestAnimationFrame(look);
})`;
