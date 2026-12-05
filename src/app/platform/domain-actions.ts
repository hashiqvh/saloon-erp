"use server";
import { randomBytes } from "node:crypto";
import { Resolver } from "node:dns/promises";
import { revalidatePath } from "next/cache";
import { requirePlatform } from "@/lib/auth";
import { scoped, audit } from "@/lib/db";
import {
  getWebsiteDomain,
  normalizeDomain,
  platformHosts,
  settingsObject,
} from "@/lib/website-domains";
import type { Prisma } from "@prisma/client";

export type DomainResult = { error?: string; success?: string };
export async function manageWebsiteDomain(
  _state: DomainResult,
  form: FormData,
): Promise<DomainResult> {
  const user = await requirePlatform();
  const tenantId = String(form.get("tenantId") ?? "");
  const operation = String(form.get("operation") ?? "");
  if (!tenantId || !["save", "verify", "remove"].includes(operation))
    return { error: "Invalid domain request." };
  try {
    let verification: ReturnType<typeof getWebsiteDomain> = null;
    if (operation === "verify") {
      verification = await scoped(user.id, tenantId, true, async (tx) => {
        const tenant = await tx.tenant.findUniqueOrThrow({
          where: { id: tenantId },
        });
        const record = getWebsiteDomain(tenant.workflowSettings);
        if (!record || tenant.customDomain !== record.hostname)
          throw new Error("Save a domain before verifying it.");
        return record;
      });
      const resolver = new Resolver({ timeout: 4000, tries: 2 });
      let records: string[][];
      try {
        records = await resolver.resolveTxt(
          `_salon-verify.${verification!.hostname}`,
        );
      } catch {
        return {
          error:
            "Verification TXT record was not found yet. Check your DNS record and try again after propagation.",
        };
      }
      if (!records.some((parts) => parts.join("") === verification!.token))
        return {
          error:
            "The TXT record does not match. Copy the exact verification value below.",
        };
    }
    await scoped(user.id, tenantId, true, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
      });
      const settings = { ...settingsObject(tenant.workflowSettings) };
      let customDomain = tenant.customDomain;
      if (operation === "save") {
        customDomain = normalizeDomain(String(form.get("domain") ?? ""));
        if (
          platformHosts(process.env).has(customDomain) ||
          customDomain.endsWith(".vercel.app")
        )
          throw new Error(
            "Use a salon-owned domain, not a platform or deployment hostname.",
          );
        const existing = await tx.tenant.findUnique({
          where: { customDomain },
          select: { id: true },
        });
        if (existing && existing.id !== tenantId)
          throw new Error("This domain is already assigned to another salon.");
        settings.websiteDomain = {
          hostname: customDomain,
          token: `salon-verification=${randomBytes(24).toString("hex")}`,
          verifiedAt: null,
        };
      } else if (operation === "remove") {
        customDomain = null;
        delete settings.websiteDomain;
      } else {
        const current = getWebsiteDomain(settings);
        if (
          !verification ||
          !current ||
          current.token !== verification.token ||
          current.hostname !== verification.hostname ||
          customDomain !== current.hostname
        )
          throw new Error("Domain settings changed. Verify again.");
        settings.websiteDomain = {
          ...current,
          verifiedAt: new Date().toISOString(),
        };
      }
      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          customDomain,
          workflowSettings: settings as Prisma.InputJsonObject,
        },
      });
      await audit(
        tx,
        user.id,
        tenantId,
        `website.domain.${operation}`,
        customDomain ?? "removed",
      );
    });
    revalidatePath("/platform", "layout");
    return {
      success:
        operation === "verify"
          ? "Ownership verified. Complete the hosting and DNS steps below to serve this domain."
          : operation === "remove"
            ? "Custom domain removed."
            : "Domain saved. Add the TXT record below, then verify ownership.",
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    )
      return { error: "This domain is already assigned to another salon." };
    return {
      error:
        error instanceof Error ? error.message : "Could not update domain.",
    };
  }
}
