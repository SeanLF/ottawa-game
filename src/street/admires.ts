import rules from "./admired.json" with { type: "json" };

const luck = (own: number, salt: number): number => (own * salt) % 1;
export const admires = (own: number, far: number): "greets" | "films" | null =>
  far > rules.far || luck(own, 0.3819660113) >= rules.share
    ? null
    : luck(own, 0.8660254038) < rules.films
      ? "films"
      : "greets";
