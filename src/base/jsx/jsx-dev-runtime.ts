import { Fragment, jsxDEV as make } from "react/jsx-dev-runtime";
import { told } from "./told.ts";

export type { JSX } from "react/jsx-runtime";
export { Fragment };
export const jsxDEV: typeof make = (type, props, ...rest) =>
  make(type, told(props as Record<string, unknown>), ...rest);
