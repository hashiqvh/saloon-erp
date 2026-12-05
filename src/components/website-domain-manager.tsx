"use client";
import { useActionState } from "react";
import { manageWebsiteDomain } from "@/app/platform/domain-actions";
import { getWebsiteDomain } from "@/lib/website-domains";

export function DomainManager({
  tenantId,
  domain,
  settings,
}: {
  tenantId: string;
  domain: string | null;
  settings: unknown;
}) {
  const [state, action, pending] = useActionState(manageWebsiteDomain, {});
  const record = getWebsiteDomain(settings);
  const verified = record?.hostname === domain && !!record.verifiedAt;
  return (
    <section
      className="website-admin-card website-admin-card-body"
      style={{ marginTop: 24 }}
    >
      <h2>Custom domain</h2>
      <p>
        Give this salon its own address. Domain ownership and hosting setup are
        separate steps.
      </p>
      <form action={action} style={{ display: "grid", gap: 12 }}>
        <input type="hidden" name="tenantId" value={tenantId} />
        <div className="website-editor-fields">
          <label className="website-editor-wide">
            Salon domain
            <input
              name="domain"
              defaultValue={domain ?? ""}
              placeholder="salon.example.com"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button
            className="website-admin-primary"
            name="operation"
            value="save"
            disabled={pending}
          >
            Save domain
          </button>
          {domain && (
            <button
              className="website-admin-secondary"
              name="operation"
              value="remove"
              disabled={pending}
            >
              Remove domain
            </button>
          )}
        </div>
      </form>
      {domain && (
        <div style={{ marginTop: 20, overflowWrap: "anywhere" }}>
          <p>
            <strong>
              {verified ? "Ownership verified" : "Ownership not verified"}
            </strong>{" "}
            · {domain}
          </p>
          {record?.hostname === domain && (
            <>
              <p>Add this record in your domain provider’s DNS settings:</p>
              <dl>
                <dt>Type</dt>
                <dd>TXT</dd>
                <dt>Name</dt>
                <dd>
                  <code>_salon-verify.{domain}</code>
                </dd>
                <dt>Value</dt>
                <dd>
                  <code>{record.token}</code>
                </dd>
              </dl>
              <p>
                Some DNS providers append the zone name automatically. Enter
                only the relative name in that case.
              </p>
              <form action={action}>
                <input type="hidden" name="tenantId" value={tenantId} />
                <button
                  className="website-admin-primary"
                  name="operation"
                  value="verify"
                  disabled={pending}
                >
                  {pending ? "Checking…" : "Verify ownership"}
                </button>
              </form>
            </>
          )}
          {!record && (
            <p>
              Save this domain again to generate an ownership verification
              record.
            </p>
          )}
          <h3>Connect hosting</h3>
          <p>
            In Vercel, add this exact domain to this project’s Settings →
            Domains. Copy the A or CNAME record Vercel provides into your DNS
            provider. Vercel provisions HTTPS after DNS is correct.
          </p>
          <p>
            For your own server, point the domain to the server and configure
            its reverse proxy and HTTPS certificate for this app. Keep APP_URL
            set to the main platform URL and configure INTERNAL_SECRET on the
            app.
          </p>
          <p>
            This screen verifies ownership; it does not change DNS, provision
            certificates or attach the domain to your hosting provider.
          </p>
          {verified && (
            <a href={`https://${domain}`} target="_blank" rel="noreferrer">
              Open domain ↗
            </a>
          )}
        </div>
      )}
      {state.error && <p role="alert">{state.error}</p>}
      {state.success && <p role="status">{state.success}</p>}
    </section>
  );
}
