import { z } from "zod";

export const LEVELS = ["low", "medium", "high"] as const;
export const CHOICES = ["automatic", ...LEVELS] as const;
const WAYS = ["needed", "always", "never"] as const;
export type Way = (typeof WAYS)[number];

const TONGUES = ["en", "fr"] as const;
export type Tongue = (typeof TONGUES)[number];
export const COLOURS = ["usual", "protan", "deutan", "tritan"] as const;
export const shape = z.object({
  tongue: z.enum(TONGUES).default("en"),
  size: z.number().min(0.9).max(1.6).multipleOf(0.1).default(1.1),
  mute: z.boolean().default(false),
  loud: z.number().min(0).max(1).multipleOf(0.1).default(1),
  music: z.number().min(0).max(1).multipleOf(0.1).default(0.5),
  voices: z.number().min(0).max(1).multipleOf(0.1).default(1),
  detail: z.enum(CHOICES).default("automatic"),
  contrast: z.enum(["usual", "more"]).default("usual"),
  colours: z.enum(COLOURS).default("usual"),
  status: z.enum(WAYS).default("needed"),
  chart: z.enum(["always", "never"]).default("always"),
  radio: z.enum(WAYS).default("needed"),
  stats: z.enum(["off", "small", "large"]).default("off"),
});
export type Ease = z.infer<typeof shape>;
