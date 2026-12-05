import { z } from "zod";

const imageUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Use a public HTTPS image URL.");

export const transformationSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(600).default(""),
  beforeImage: imageUrl.refine(Boolean, "Add a before photo."),
  afterImage: imageUrl.refine(Boolean, "Add an after photo."),
  service: z.string().trim().max(100).default(""),
  duration: z.string().trim().max(60).default(""),
  stylist: z.string().trim().max(100).default(""),
});
export type Transformation = z.infer<typeof transformationSchema>;

export const websiteSettingsSchema = z.object({
  currency: z.enum(["AED", "INR"]).default("AED"),
  transformationsEnabled: z.boolean().default(true),
  transformations: z.array(transformationSchema).max(6).default([]),
  theme: z.enum(["scissor", "sage", "rose"]).default("scissor"),
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Choose a six-digit hex color.")
    .default("#c6a477"),
  heroTitle: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .default("A fresh cut. A new perspective."),
  heroSubtitle: z
    .string()
    .trim()
    .max(500)
    .default(
      "Thoughtful care, expert styling, and a little time for yourself.",
    ),
  aboutTitle: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .default("Good hair. Great company."),
  aboutText: z
    .string()
    .trim()
    .max(2000)
    .default(
      "Welcome to a space made for you. Discover our treatments, meet your next look, and leave feeling your best.",
    ),
  heroImage: imageUrl.default(""),
  aboutImage: imageUrl.default(""),
  gallery: z
    .array(imageUrl.refine(Boolean, "Enter an image URL."))
    .max(8)
    .default([]),
  published: z.boolean().default(true),
});
export type WebsiteSettings = z.infer<typeof websiteSettingsSchema>;

/** Read only website-owned fields; old or partial JSON remains safe to render. */
export function getWebsiteSettings(workflowSettings: unknown): WebsiteSettings {
  const defaults = websiteSettingsSchema.parse({});
  if (
    !workflowSettings ||
    typeof workflowSettings !== "object" ||
    Array.isArray(workflowSettings)
  )
    return defaults;
  const raw = (workflowSettings as Record<string, unknown>).website;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const result: Record<string, unknown> = { ...defaults };
  for (const key of Object.keys(
    websiteSettingsSchema.shape,
  ) as (keyof WebsiteSettings)[]) {
    const parsed = websiteSettingsSchema.shape[key].safeParse(
      (raw as Record<string, unknown>)[key],
    );
    if (parsed.success) result[key] = parsed.data;
  }
  return result as WebsiteSettings;
}
