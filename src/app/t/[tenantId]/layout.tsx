import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { paddlecraftLinks } from "@/lib/navigation";
import { PaddlecraftShell } from "@/components/paddlecraft-shell";

export default async function TenantLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;

  // Run both in parallel to minimise connection hold time
  const [user, tenant] = await Promise.all([
    requireUser(),
    db.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, logo: true },
    }),
  ]);

  const links = paddlecraftLinks(tenantId);

  return (
    <PaddlecraftShell
      tenantId={tenantId}
      name={tenant?.name ?? "Salon"}
      user={user.name}
      appearance={user.appearance}
      links={links}
      logo={tenant?.logo ? `/t/${tenantId}/logo` : undefined}
    >
      {children}
    </PaddlecraftShell>
  );
}
