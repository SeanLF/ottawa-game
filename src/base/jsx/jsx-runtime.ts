import { Fragment, jsx as make, jsxs as makes } from "react/jsx-runtime";
import { told } from "./translate-props.ts";

export type { JSX } from "react/jsx-runtime";
export { Fragment };
export const jsx: typeof make = (type, props, key) => make(type, told(props as Record<string, unknown>), key);
export const jsxs: typeof makes = (type, props, key) => makes(type, told(props as Record<string, unknown>), key);
