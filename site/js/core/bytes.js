/**
 * @param {string} b64
 * @returns {Promise<ArrayBuffer>}
 */
export const gunzip = (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
