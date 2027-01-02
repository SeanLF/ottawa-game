import type { Body } from "../../life/people/pose.ts";

export const ballTouches = (body: Body, kept: readonly number[], round: (list: number[]) => number[]): number[][] => {
  const of = (name: string) => body.names.indexOf(name);
  return ["l", "r"].map((side) => {
    const at = body.rest[of(`ball_${side}`)],
      foot = body.rest[of(`foot_${side}`)];
    return [kept.indexOf(of(`foot_${side}`)), ...round(at.clone().sub(foot).toArray()), +at.y.toFixed(5)];
  });
};
