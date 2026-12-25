import { world } from "../world";

/** Whose body he has now: the name of the person's files. */
export const who = (): string => world.get().who;
