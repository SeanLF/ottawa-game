export const BONE =
  "mat4 boneAt(float b, float row) { ivec2 o = ivec2(int(b + 0.5) * 3, int(row + 0.5)); return transpose(mat4(texelFetch(uBones, o, 0), texelFetch(uBones, o + ivec2(1, 0), 0), texelFetch(uBones, o + ivec2(2, 0), 0), vec4(0.0, 0.0, 0.0, 1.0))); }";
export const LAID =
  "vec4 there = instanceMatrix * vec4(transformed, 1.0); float up = max(0.0, there.y - floorAt); there.xz -= uSun.xz / uSun.y * up; there.y = floorAt + 0.035; transformed = (inverse(instanceMatrix) * there).xyz;";
