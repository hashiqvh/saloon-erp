import { cache } from "react";
import { scoped, type Tx } from "@/lib/db";
import { getWebsiteSettings } from "@/lib/website-settings";

/** Deliberately narrow public projection; never return workflow or account data. */
async function readPublicSalon(tx: Tx, slug: string) {
  const row = await tx.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      arabicName: true,
      email: true,
      phone: true,
      address: true,
      color: true,
      footer: true,
      whatsapp: true,
      slug: true,
      status: true,
      workflowSettings: true,
    },
  });
  if (!row || row.status !== "active") return null;
  const settings = getWebsiteSettings(row.workflowSettings);
  if (!settings.published) return null;
  const { workflowSettings: _private, status: _status, ...tenant } = row;
  return { tenant, settings };
}

/** Reuse one connection for the public lookup and tenant-scoped projection. */
export async function withPublicSalon<T>(
  slug: string,
  read: (
    tx: Tx,
    salon: NonNullable<Awaited<ReturnType<typeof readPublicSalon>>>,
  ) => Promise<T>,
): Promise<T | null> {
  return scoped("", "", true, async (tx) => {
    const salon = await readPublicSalon(tx, slug);
    if (!salon) return null;
    await tx.$queryRaw`SELECT set_config('app.tenant_id',${salon.tenant.id},true), set_config('app.platform','false',true)`;
    return read(tx, salon);
  });
}

export const getPublicSalon = cache((slug: string) =>
  withPublicSalon(slug, async (_tx, salon) => salon),
);
