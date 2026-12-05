"use server";
import { revalidatePath } from "next/cache";
import { requirePlatform } from "@/lib/auth";
import { audit, scoped } from "@/lib/db";
import { websiteSettingsSchema } from "@/lib/website-settings";
import type { Prisma } from "@prisma/client";

export type WebsiteSaveState = { error?: string; success?: string };
export async function saveWebsite(
  _previous: WebsiteSaveState,
  form: FormData,
): Promise<WebsiteSaveState> {
  const user = await requirePlatform();
  const tenantId = String(form.get("tenantId") ?? "");
  if (!tenantId || tenantId.length > 100)
    return { error: "Choose a valid salon." };
  let transformations: unknown;
  try {
    transformations = JSON.parse(String(form.get("transformations") ?? "[]"));
  } catch {
    return { error: "Could not read transformation details." };
  }
  const parsed = websiteSettingsSchema.safeParse({
    currency: form.get("currency") ?? "AED",
    transformationsEnabled: form.get("transformationsEnabled") === "on",
    transformations,
    theme: form.get("theme"),
    accent: form.get("accent"),
    heroTitle: form.get("heroTitle"),
    heroSubtitle: form.get("heroSubtitle"),
    aboutTitle: form.get("aboutTitle"),
    aboutText: form.get("aboutText"),
    heroImage: form.get("heroImage"),
    aboutImage: form.get("aboutImage"),
    gallery: String(form.get("gallery") ?? "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    published: form.get("published") === "on",
  });
  if (!parsed.success)
    return {
      error: parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join(" "),
    };
  try {
    const slug = await scoped(user.id, tenantId, true, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { workflowSettings: true, slug: true },
      });
      const existing =
        tenant.workflowSettings &&
        typeof tenant.workflowSettings === "object" &&
        !Array.isArray(tenant.workflowSettings)
          ? tenant.workflowSettings
          : {};
      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          workflowSettings: {
            ...existing,
            website: parsed.data,
          } as Prisma.InputJsonValue,
        },
      });
      await audit(
        tx,
        user.id,
        tenantId,
        "website.updated",
        `Theme: ${parsed.data.theme}; published: ${parsed.data.published}`,
      );
      return tenant.slug;
    });
    revalidatePath(`/${slug}`);
    revalidatePath("/platform/websites");
    revalidatePath(`/platform/websites/${tenantId}`);
    return { success: "Website settings saved." };
  } catch (error) {
    console.error(
      "Website settings save failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    return { error: "The website could not be saved. Please try again." };
  }
}
