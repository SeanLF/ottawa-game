import * as THREE from "three";

const LEAST = 0.02;
/** Streaks at the edges of the picture while we rush. The middle is not drawn over, so it stays as sharp as it was. */
export const smear = (renderer: THREE.WebGLRenderer) => {
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    scene = new THREE.Scene(),
    size = new THREE.Vector2(),
    much = { value: 0 },
    heart = { value: new THREE.Vector2(0.5, 0.5) },
    wide = { value: 1.6 },
    seen: { value: THREE.FramebufferTexture | null } = { value: null };
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      uniforms: { seen, much, heart, wide },
      vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `uniform sampler2D seen; uniform float much; uniform vec2 heart; uniform float wide; varying vec2 at;
void main() {
  vec2 away = at - heart; float far = length(away * vec2(wide, 1.0)), edge = smoothstep(0.3, 0.95, far) * much;
  if (edge < 0.01) discard;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 sum = vec3(0.0);
  for (int k = 0; k < 12; k++) sum += texture2D(seen, at - away * edge * 0.34 * (float(k) + grain) / 12.0).rgb;
  gl_FragColor = vec4(sum / 12.0, smoothstep(0.0, 0.25, edge));
}`,
    }),
  );
  sheet.frustumCulled = false;
  scene.add(sheet);
  return (k: number, x = 0.5, y = 0.5): void => {
    if (k < LEAST) {
      if (seen.value && k === 0) {
        seen.value.dispose();
        seen.value = null;
      }
      return;
    }
    renderer.getDrawingBufferSize(size);
    if (seen.value?.image.width !== size.x || seen.value.image.height !== size.y) {
      seen.value?.dispose();
      seen.value = new THREE.FramebufferTexture(size.x, size.y);
      seen.value.minFilter = seen.value.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(seen.value);
    much.value = k;
    heart.value.set(x, y);
    wide.value = size.x / size.y;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(scene, eye);
    renderer.autoClear = autoClear;
  };
};
