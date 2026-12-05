import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatform } from "@/lib/auth";
import { scoped } from "@/lib/db";
import { getWebsiteSettings } from "@/lib/website-settings";
import { DomainManager } from "@/components/website-domain-manager";
import { WebsiteEditor } from "../website-editor";

export default async function WebsiteEditorPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const user = await requirePlatform();
  const { tenantId } = await params;
  const tenant = await scoped(user.id, tenantId, true, (tx) =>
    tx.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        workflowSettings: true,
        customDomain: true,
      },
    }),
  );
  if (!tenant) notFound();
  return (
    <>
      <Link href="/platform/websites">← All salon websites</Link>
      <div className="website-admin-heading">
        <div>
          <p className="website-admin-eyebrow">Website studio</p>
          <h1>{tenant.name}</h1>
          <p>
            Customize this salon’s public website. Changes apply only to this
            salon.
          </p>
        </div>
        <Link
          className="website-admin-secondary"
          href={`/${tenant.slug}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View website ↗
        </Link>
      </div>
      <WebsiteEditor
        tenantId={tenant.id}
        settings={getWebsiteSettings(tenant.workflowSettings)}
      />
      <DomainManager
        tenantId={tenant.id}
        domain={tenant.customDomain}
        settings={tenant.workflowSettings}
      />
    </>
  );
}
