import { tenantAccess, requireUser } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Heading, Panel, Field, Hidden, Badge } from "./ui";
import { Form } from "./form";
import { mutate } from "@/app/actions";
import { AppearancePicker } from "./appearance-picker";

export async function PaddlecraftSettings({ tenantId }: { tenantId: string }) {
  const user = await requireUser();
  const data = await tenantAccess(tenantId, "settings.manage", false, async (tx, ctx) => {
    const branches = await tx.branch.findMany({
      where: {
        tenantId,
        active: true,
        ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
      },
      orderBy: { name: "asc" },
    });

    const hours = await tx.salonHours.findMany({
      where: { tenantId, branchId: { in: branches.map((b) => b.id) } },
    });

    const services = await tx.service.findMany({
      where: { tenantId, active: true, kind: "single" },
      orderBy: { name: "asc" },
      take: 200,
    });

    const packages = await tx.service.findMany({
      where: { tenantId, active: true, kind: "combo" },
      orderBy: { name: "asc" },
      take: 100,
    });

    const employees = await tx.employee.findMany({
      where: { tenantId, active: true },
      orderBy: { name: "asc" },
      take: 200,
    });

    const whatsappAcct = await tx.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: {
        name: true,
        slug: true,
        phone: true,
        address: true,
        email: true,
        arabicName: true,
        footer: true,
        color: true,
        logo: true,
        logoType: true,
      },
    });

    return { ctx, branches, hours, services, packages, employees, tenant: whatsappAcct };
  });

  const links = paddlecraftLinks(tenantId, data.ctx.role);
  const editable = writable(data.ctx.tenant);
  const t = data.ctx.tenant;

  return (
    <PaddlecraftShell
      tenantId={tenantId}
      name={t.name}
      user={user.name}
      appearance={user.appearance}
      section="paddlecraft-settings"
      links={links}
      color={t.color}
      logo={t.logo ? `/t/${tenantId}/logo` : undefined}
    >
      <Heading
        eyebrow={`${t.name.toUpperCase()} / SETTINGS`}
        title="Settings"
      >
        <Badge>{data.ctx.role.name}</Badge>
      </Heading>

      {!editable && (
        <p className="notice warning">Subscription expired — workspace is read-only.</p>
      )}

      {/* Appearance */}
      <Panel
        title="Appearance"
        description="Choose your preferred colour scheme for this device."
      >
        <AppearancePicker tenantId={tenantId} current={user.appearance} />
      </Panel>

      {/* Salon profile */}
      <Panel
        title="Salon profile"
        description="Name, logo, and contact information displayed on the WaitHere Customer App."
      >
        <Form action={mutate} disabled={!editable} className="grid-form">
          <Hidden name="op" value="branding.save" />
          <Hidden name="tenantId" value={tenantId} />
          <Field label="Salon name" name="name" value={data.tenant.name} />
          <Field
            label="Name (secondary language)"
            name="arabicName"
            value={data.tenant.arabicName}
            required={false}
          />
          <Field label="Phone" name="phone" value={data.tenant.phone} required={false} />
          <Field label="Email" name="email" value={data.tenant.email} type="email" required={false} />
          <Field label="Address" name="address" value={data.tenant.address} required={false} />
          <Field
            label="Footer / terms"
            name="footer"
            value={data.tenant.footer}
            required={false}
          />
          <label className="field">
            Brand color
            <input name="color" type="color" defaultValue={t.color} />
          </label>
          <label className="field">
            Salon logo (PNG/JPEG, max. 500 KB)
            <input type="file" name="logo" accept="image/png,image/jpeg" />
          </label>
          {data.tenant.logo && (
            <label className="check">
              <input type="checkbox" name="removeLogo" />
              Remove current logo
            </label>
          )}
        </Form>
      </Panel>

      {/* Operating hours — link to dedicated hours section */}
      <Panel
        title="Operating hours"
        description="Configure branch hours and availability for the WaitHere Customer App."
      >
        <p>
          Operating hours are managed per branch in the{" "}
          <a href={`/t/${tenantId}/schedule`}>Hours &amp; availability</a> section.
        </p>
        {data.hours.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Branch</th>
                  <th>Opens</th>
                  <th>Closes</th>
                </tr>
              </thead>
              <tbody>
                {data.hours.map((h) => {
                  const branch = data.branches.find((b) => b.id === h.branchId);
                  const toTime = (min: number) => {
                    const hh = Math.floor(min / 60);
                    const mm = min % 60;
                    const ampm = hh < 12 ? "AM" : "PM";
                    const h12 = hh % 12 || 12;
                    return `${h12}:${String(mm).padStart(2, "0")} ${ampm}`;
                  };
                  return (
                    <tr key={h.id}>
                      <td>{branch?.name ?? h.branchId}</td>
                      <td>{toTime(h.openMinute)}</td>
                      <td>{toTime(h.closeMinute)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Services summary */}
      <Panel
        title="Services &amp; prices"
        description="Manage your treatment catalog in the services section."
      >
        <p>
          <a href={`/t/${tenantId}/services`}>Manage treatments &amp; services</a>
          {" "}·{" "}
          <a href={`/t/${tenantId}/services`}>Manage packages</a>
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th>Category</th>
                <th className="num">Price (₹)</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {data.services.slice(0, 20).map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.category}</td>
                  <td className="num">₹{Number(s.serviceFee).toLocaleString("en-IN")}</td>
                  <td>{s.durationMinutes} min</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.services.length === 0 && (
            <p className="empty">No services added yet.</p>
          )}
          {data.services.length > 20 && (
            <p className="empty">Showing 20 of {data.services.length} services. <a href={`/t/${tenantId}/services`}>View all</a></p>
          )}
        </div>
      </Panel>

      {/* Staff */}
      <Panel
        title="Staff management"
        description="Manage stylists and their branch assignments."
      >
        <p>
          <a href={`/t/${tenantId}/employees`}>Manage staff &amp; stylists</a>
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Branch</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {data.employees.slice(0, 20).map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  <td>{data.branches.find((b) => b.id === e.branchId)?.name ?? "—"}</td>
                  <td>{e.jobTitle}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.employees.length === 0 && (
            <p className="empty">No staff added yet.</p>
          )}
        </div>
      </Panel>

      {/* WhatsApp */}
      <Panel
        title="WhatsApp contact"
        description="WhatsApp integration is configured in the WhatsApp booking section."
      >
        <p>
          <a href={`/t/${tenantId}/whatsapp`}>Configure WhatsApp booking</a>
        </p>
      </Panel>

      {/* Customer App */}
      <Panel
        title="WaitHere Customer App"
        description="Your salon's public page on the WaitHere platform."
      >
        <dl>
          <dt>Public page URL</dt>
          <dd>
            <a
              href={`/api/waithere/${data.tenant.slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              /api/waithere/{data.tenant.slug}
            </a>
          </dd>
          <dt>Salon slug</dt>
          <dd>
            <code>{data.tenant.slug}</code>
          </dd>
        </dl>
        <p className="notice info">
          The Customer App is updated automatically when you open/close the shop,
          record Customer In, or complete a service.
        </p>
      </Panel>

      {/* Account & security link */}
      <Panel title="Account &amp; security">
        <p>
          Manage staff logins, roles, and permissions in{" "}
          <a href={`/t/${tenantId}/employees`}>Team &amp; stylists</a> and{" "}
          <a href={`/t/${tenantId}/roles`}>Roles &amp; permissions</a>.
        </p>
        <p>
          <a href="/profile">Update your password and security settings</a>
        </p>
      </Panel>
    </PaddlecraftShell>
  );
}
