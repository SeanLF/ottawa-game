interface Sent {
  data?: Sent;
  onUploadCallback?: () => void;
}
export interface Counter {
  createAttribute(attribute: Sent): void;
  createIndexAttribute(attribute: Sent): void;
}
export const tellsUploads = (counter: Counter): void => {
  for (const name of ["createAttribute", "createIndexAttribute"] as const) {
    const count = counter[name].bind(counter);
    counter[name] = (attribute) => {
      count(attribute);
      (attribute.data ?? attribute).onUploadCallback?.();
    };
  }
};
