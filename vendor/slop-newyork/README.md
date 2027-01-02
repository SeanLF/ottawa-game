# slop-newyork cars

Source: [mrdoob/slop-newyork](https://github.com/mrdoob/slop-newyork/tree/60b1e564c4a1aafe6433192e68e429e183f6cf9b), commit `60b1e564c4a1aafe6433192e68e429e183f6cf9b`. See [LICENSE](LICENSE).

- `cars.js`: white Ontario plates with blue lettering, a generic taxi plate footer, and taxi rooftop ads without New York references. Ottawa uses the civilian style, without NYPD, TLC or borough markings.
- `cars.js` accepts Ottawa’s paint pattern as a colour node in the existing body material. Ottawa uses the original bar geometry and its own siren lights.
- `cars.js` also exposes its existing body occlusion to Three.js indirect lighting.
- `tsl-materials.js`: keeps only the three uniforms read by `cars.js`.
- `cars.js` can open the body’s top under the glasshouse and take a cabin to merge inside (`src/life/traffic/car-interior.ts`).
- `vehicles.js` and `random.js`: copied unchanged.
- `cars.d.ts`: local types for the exports Ottawa uses.
