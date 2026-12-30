interface Sent {
  data?: Sent;
  onUploadCallback?: () => void;
}
type Counts = (attribute: Sent) => void;
export interface Counter {
  createAttribute: Counts;
  createIndexAttribute: Counts;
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
