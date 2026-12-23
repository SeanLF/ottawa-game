export const gunzip = async (b64) => {
  const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
