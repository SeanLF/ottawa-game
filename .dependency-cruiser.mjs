export default {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    { name: 'resolvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
    {
      name: 'core-imports-only-core',
      severity: 'error',
      from: { path: '^site/js/core/' },
      to: { pathNot: '^site/js/core/' },
    },
    {
      name: 'render-imports-core-render-vendor',
      severity: 'error',
      from: { path: '^site/js/render/' },
      to: { path: '^site/js/', pathNot: '^site/js/(core|render|vendor)/' },
    },
    {
      name: 'only-main-imports-app',
      severity: 'error',
      from: { pathNot: '^site/js/(app/|main[.]js$)' },
      to: { path: '^site/js/app/' },
    },
    {
      name: 'vendor-imports-only-uniforms',
      severity: 'error',
      from: { path: '^site/js/vendor/' },
      to: { path: '^site/js/', pathNot: '^site/js/(vendor/|render/uniforms[.]js$)' },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'default'] },
  },
};
