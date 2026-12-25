/** The colours of open water, its ice and its snow. The sheets in the blocks and the ground of the far city both take them from here, so that a river has no line where the one ends and the other begins. `seen` fades a pattern that is finer than a pixel to its middle: 1 shows it, 0 hides it. */
export const TINT = `
vec3 murky(float dream) { return mix(vec3(0.020, 0.040, 0.040), vec3(0.020, 0.046, 0.044), dream); }
float ruffled(vec2 at, float seen) { return 0.85 + 0.35 * mix(0.5, noise2(at * 0.07 + uT * 0.01), seen); }
vec3 iced(vec2 at, float seen) { return mix(vec3(0.26, 0.34, 0.37), vec3(0.44, 0.52, 0.56), mix(0.5, fbm(at * 0.22), seen)); }
float drifted(vec2 at, float seen) { return smoothstep(0.40, 0.64, mix(0.5, fbm(at * vec2(0.05, 0.08) + 3.0), seen)); }
/** How much snow lies on the ice of a river, away from any lane that is swept. */
float snowed(float drift) { return mix(0.55, 1.0, drift) * 0.97; }`;
