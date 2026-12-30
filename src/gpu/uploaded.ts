interface Sent {
  onUploadCallback?: () => void;
}
type Sends = (attribute: object) => void;
export interface Uploads {
  getBufferAttribute: (attribute: object) => Sent;
  createAttribute: Sends;
  createIndexAttribute: Sends;
}
export const tellsUploads = (backend: Uploads): void => {
  for (const name of ["createAttribute", "createIndexAttribute"] as const) {
    const send = backend[name].bind(backend);
    backend[name] = (attribute) => {
      send(attribute);
      backend.getBufferAttribute(attribute).onUploadCallback?.();
    };
  }
};
