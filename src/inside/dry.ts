import { uWet } from "../winter/season";

/** Does something while there is no rain: a material keeps for ever how wet the city was when it was first compiled, and it never rains in a room. */
export const dry = (what: () => void): void => {
  const wet = uWet.value;
  uWet.value = 0;
  try {
    what();
  } finally {
    uWet.value = wet;
  }
};
