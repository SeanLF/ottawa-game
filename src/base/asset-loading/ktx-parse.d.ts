declare module "three/examples/jsm/libs/ktx-parse.module.js" {
  export const KHR_DF_PRIMARIES_BT709: number;
  export const KHR_DF_PRIMARIES_UNSPECIFIED: number;
  export const KHR_DF_TRANSFER_LINEAR: number;
  export const KHR_DF_TRANSFER_SRGB: number;
  export const VK_FORMAT_ASTC_4x4_SRGB_BLOCK: number;
  export const VK_FORMAT_UNDEFINED: number;
  export interface KtxLevel {
    levelData: Uint8Array;
    uncompressedByteLength: number;
  }
  export interface KtxContainer {
    vkFormat: number;
    layerCount: number;
    dataFormatDescriptor: { transferFunction: number; colorPrimaries: number }[];
    pixelWidth: number;
    pixelHeight: number;
    supercompressionScheme: number;
    levels: KtxLevel[];
  }
  export function read(data: Uint8Array): KtxContainer;
}
