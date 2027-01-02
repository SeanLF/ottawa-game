import { ready } from "three/addons/utils/MeshletGeometryUtils.js";
import { clustered, type Shape } from "./clusters.ts";

self.addEventListener("message", async ({ data }: MessageEvent<Shape>) => {
  await ready;
  try {
    const made = clustered(data);
    postMessage(made, {
      transfer: [made.chunkArray.buffer, made.vertexArray.buffer, made.indexArray.buffer],
    });
  } catch (error) {
    postMessage(String(error));
  }
});
