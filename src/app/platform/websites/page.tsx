import Link from "next/link";
import { requirePlatform } from "@/lib/auth";
import { scoped } from "@/lib/db";
import { getWebsiteSettings } from "@/lib/website-settings";

export default async function WebsitesPage() {
  const user = await requirePlatform();
  const tenants = await scoped(user.id, "", true, (tx) =>
    tx.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        workflowSettings: true,
        customDomain: true,
      },
      orderBy: { name: "asc" },
    }),
  );
  return (
    <>
      <div className="website-admin-heading">
        <div>
          <p className="website-admin-eyebrow">Platform owner</p>
          <h1>Salon websites</h1>
          <p>One platform. A distinct home for every salon.</p>
        </div>
      </div>
      <div className="website-admin-grid">
        {tenants.map((tenant) => {
          const settings = getWebsiteSettings(tenant.workflowSettings);
          return (
            <article className="website-admin-card" key={tenant.id}>
              <div
                className={`website-theme-swatch ${settings.theme}`}
                style={{ borderBottomColor: settings.accent }}
              >
                <span>{tenant.name}</span>
                <strong>{settings.heroTitle}</strong>
              </div>
              <div className="website-admin-card-body">
                <span className="website-admin-tag">
                  {settings.published ? "Published" : "Unpublished"} ·{" "}
                  {tenant.status}
                </span>
                <h2>{tenant.name}</h2>
                <p>
                  /{tenant.slug}
                  {tenant.customDomain ? ` · ${tenant.customDomain}` : ""}
                </p>
                <div className="website-admin-actions">
                  <Link
                    className="website-admin-primary"
                    href={`/platform/websites/${tenant.id}`}
                  >
                    Customize website
                  </Link>
                  <Link
                    href={`/${tenant.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View site ↗
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {tenants.length === 0 && <p>No salons have been created yet.</p>}
    </>
  );
}
