import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Panel, Field, Hidden, Badge } from "./ui";
import { Form } from "./form";
import { Heading } from "./ui";
import { mutate } from "@/app/actions";
import { AppearancePicker } from "./appearance-picker";

export async function PaddlecraftSettings({
  tenantId,
}: {
  tenantId: string;
}) {
  const user = await requireUser();

  const data = await tenantAccess(
    tenantId,
    "settings.manage",
    false,
    async (tx, ctx) => {
      const branches = await tx.branch.findMany({
        where: { tenantId, active: true },
        orderBy: { name: "asc" },
      });
      const hours = await tx.salonHours.findMany({
        where: { tenantId, branchId: { in: branches.map((b) => b.id) } },
      });
      const services = await tx.service.findMany({
        where: { tenantId, active: true, kind: "single" },
        orderBy: { name: "asc" },
        take: 50,
      });
      const employees = await tx.employee.findMany({
        where: { tenantId, active: true },
        orderBy: { name: "asc" },
        take: 50,
      });
      const tenant = await tx.tenant.findUniqueOrThrow({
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
        },
      });
      return { ctx, branches, hours, services, employees, tenant };
    },
  );

  const links = paddlecraftLinks(tenantId);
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
        <Form action={mutate} className="grid-form">
          <Hidden name="op" value="branding.save" />
          <Hidden name="tenantId" value={tenantId} />
          <Field label="Salon name" name="name" value={data.tenant.name} />
          <Field
            label="Name (secondary language)"
            name="arabicName"
            value={data.tenant.arabicName}
            required={false}
          />
          <Field
            label="Phone"
            name="phone"
            value={data.tenant.phone}
            required={false}
          />
          <Field
            label="Email"
            name="email"
            value={data.tenant.email}
            type="email"
            required={false}
          />
          <Field
            label="Address"
            name="address"
            value={data.tenant.address}
            required={false}
          />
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
        </Form>
      </Panel>

      {/* Business hours */}
      <Panel
        title="Business hours"
        description="Configure opening and closing times per branch."
      >
        {data.hours.length > 0 ? (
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
        ) : (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            No hours configured yet.
          </p>
        )}
      </Panel>

      {/* Services */}
      <Panel
        title="Services"
        description="Manage your treatment catalogue."
      >
        {data.services.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th className="num">Price (₹)</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {data.services.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td className="num">
                      ₹{Number(s.serviceFee).toLocaleString("en-IN")}
                    </td>
                    <td>{s.durationMinutes} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            No services added yet.
          </p>
        )}
      </Panel>

      {/* Staff */}
      <Panel title="Staff management">
        {data.employees.length > 0 ? (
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
                {data.employees.map((e) => (
                  <tr key={e.id}>
                    <td>{e.name}</td>
                    <td>
                      {data.branches.find((b) => b.id === e.branchId)?.name ??
                        "—"}
                    </td>
                    <td>{e.jobTitle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            No staff added yet.
          </p>
        )}
      </Panel>

      {/* WaitHere Customer App */}
      <Panel
        title="WaitHere Customer App"
        description="Your salon's public page on the WaitHere platform."
      >
        <dl>
          <dt style={{ fontWeight: 600, fontSize: 13, color: "var(--muted)" }}>
            Public page URL
          </dt>
          <dd style={{ marginBottom: 12 }}>
            <a
              href={`/api/waithere/${data.tenant.slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              /api/waithere/{data.tenant.slug}
            </a>
          </dd>
          <dt style={{ fontWeight: 600, fontSize: 13, color: "var(--muted)" }}>
            Salon slug
          </dt>
          <dd>
            <code>{data.tenant.slug}</code>
          </dd>
        </dl>
        <p className="notice info" style={{ marginTop: 12 }}>
          The Customer App updates automatically when you open/close the shop,
          record Customer In, or complete a service.
        </p>
      </Panel>

      {/* Account */}
      <Panel title="Account &amp; security">
        <p style={{ fontSize: 14, color: "var(--muted)" }}>
          Signed in as <strong style={{ color: "var(--text)" }}>{user.email}</strong>
        </p>
      </Panel>
    </PaddlecraftShell>
  );
}
