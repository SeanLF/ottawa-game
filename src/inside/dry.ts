import { uWet } from "../core/values.ts";

export const dry = (what: () => void): void => {
  const wet = uWet.value;
  uWet.value = 0;
  try {
    what();
  } finally {
    uWet.value = wet;
  }
};
