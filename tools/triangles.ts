export const TRIANGLES = `(() => {
  const most = (window.__triangles = { drawn: 0, shaded: 0 }),
    tally = new WeakMap(),
    kind = new WeakMap(),
    add = (encoder, triangles) => tally.set(encoder, (tally.get(encoder) ?? 0) + triangles);
  for (const C of [GPURenderPassEncoder, GPURenderBundleEncoder])
    for (const name of ["draw", "drawIndexed"]) {
      const original = C.prototype[name];
      C.prototype[name] = function (...args) {
        const done = original.apply(this, args),
          [count, instances = 1] = args;
        add(this, (count / 3) * instances);
        return done;
      };
    }
  const finish = GPURenderBundleEncoder.prototype.finish;
  GPURenderBundleEncoder.prototype.finish = function (...args) {
    const bundle = finish.apply(this, args);
    tally.set(bundle, tally.get(this) ?? 0);
    return bundle;
  };
  const execute = GPURenderPassEncoder.prototype.executeBundles;
  GPURenderPassEncoder.prototype.executeBundles = function (bundles) {
    const list = Array.isArray(bundles) ? bundles : [...bundles],
      done = execute.call(this, list);
    for (const bundle of list) add(this, tally.get(bundle) ?? 0);
    return done;
  };
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
    const pass = begin.call(this, descriptor);
    kind.set(pass, descriptor.colorAttachments?.some((attachment) => attachment != null) ? "drawn" : "shaded");
    return pass;
  };
  const end = GPURenderPassEncoder.prototype.end;
  GPURenderPassEncoder.prototype.end = function (...args) {
    const done = end.apply(this, args),
      what = kind.get(this);
    if (what) {
      const triangles = tally.get(this) ?? 0;
      if (triangles > most[what]) most[what] = triangles;
    }
    return done;
  };
})();`;
