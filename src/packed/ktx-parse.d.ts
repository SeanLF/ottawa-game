declare module "three/examples/jsm/libs/ktx-parse.module.js" {
  export interface KtxLevel {
    levelData: Uint8Array;
    uncompressedByteLength: number;
  }
  export interface KtxContainer {
    pixelWidth: number;
    pixelHeight: number;
    supercompressionScheme: number;
    levels: KtxLevel[];
  }
  export function read(data: Uint8Array): KtxContainer;
}
