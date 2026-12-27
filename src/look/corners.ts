import * as THREE from "three";

/** A pixel knows where it is and how it leans. What follows from that it works out itself, and its corners do not hand it over: a phone writes all that corners hand over to memory and reads it back, for millions of them. */
const LIT = "#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )",
  SHADOW = "varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];",
  PLACE = "vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;",
  LIGHT = "directionalLightShadow = directionalLightShadows[ i ];",
  FOG = "varying float vFogDepth;",
  COLOUR = "varying vec4 vColor;",
  WORLD = "varying vec3 vWorldPosition;";
const HERE = "( cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz )";
type Chunk =
  | "shadowmap_pars_vertex"
  | "shadowmap_vertex"
  | "shadowmap_pars_fragment"
  | "lights_fragment_begin"
  | "fog_pars_vertex"
  | "fog_pars_fragment"
  | "envmap_pars_vertex"
  | "envmap_pars_fragment"
  | "color_pars_vertex"
  | "color_pars_fragment"
  | "color_vertex";
const swap = (name: Chunk, from: string, to: string, when = LIT): void => {
  const was = THREE.ShaderChunk[name];
  if (!was.includes(from)) throw new Error(`three moved its line in ${name}`);
  THREE.ShaderChunk[name] = was.replace(from, `\n${when}\n${to}\n#else\n${from}\n#endif\n`);
};
/** Once, before the first material is made. A material whose haze is no plain depth says so: FOG_ROUND for the way from the eye, FOG_OWN for one that its corners know. SOLID is for painted corners without glass: they hand over no fourth number. */
export const corners = (): void => {
  swap("shadowmap_pars_vertex", SHADOW, "");
  swap("shadowmap_vertex", PLACE, "");
  swap(
    "shadowmap_pars_fragment",
    SHADOW,
    "uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ]; vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];",
  );
  swap(
    "lights_fragment_begin",
    LIGHT,
    `${LIGHT}\nvDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * vec4( ${HERE} + inverseTransformDirection( nonPerturbedNormal, viewMatrix ) * directionalLightShadow.shadowNormalBias, 1.0 );`,
  );
  const plain = `${LIT.replace("#if ", "#if ( ")} ) && ! defined( FOG_OWN )`;
  swap("fog_pars_vertex", FOG, "float vFogDepth;", plain);
  swap(
    "fog_pars_fragment",
    FOG,
    "#ifdef FOG_ROUND\n#define vFogDepth length( vViewPosition )\n#else\n#define vFogDepth vViewPosition.z\n#endif",
    plain,
  );
  swap("envmap_pars_vertex", WORLD, "vec3 vWorldPosition;");
  swap("envmap_pars_fragment", WORLD, `#define vWorldPosition ${HERE}`);
  swap("color_pars_vertex", COLOUR, "varying vec3 vPaint; vec4 vColor;", "#ifdef SOLID");
  swap("color_pars_fragment", COLOUR, "varying vec3 vPaint;\n#define vColor vec4( vPaint, 1.0 )", "#ifdef SOLID");
  THREE.ShaderChunk.color_vertex += "\n#ifdef SOLID\nvPaint = vColor.rgb;\n#endif\n";
};
