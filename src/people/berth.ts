/** How much room somebody walking leaves round another person: a wide one round whoever lies there, unless he is a zombie looking for exactly that. */
export const berth = ({ walks, lies }: { walks: boolean; lies: boolean }, ill: boolean): number => (lies && !ill ? 1.7 : walks ? 0.65 : 0.9);
export const WIDEST = 1.7;
