import { tenantAccess } from "@/lib/auth";
import { Panel, Field, Hidden, Badge } from "./ui";
import { Form } from "./form";
import { Heading } from "./ui";
import { mutate } from "@/app/actions";
import { operate } from "@/app/operations-actions";
import { AppearancePicker } from "./appearance-picker";
import { ServicesPanel } from "./settings-services-panel";
import { StaffPanel } from "./settings-staff-panel";
import { HoursPanel } from "./settings-hours-panel";
import { WhatsAppPanel } from "./settings-whatsapp-panel";
import { PasswordPanel } from "./settings-password-panel";

export async function PaddlecraftSettings({
  tenantId,
}: {
  tenantId: string;
}) {
  const data = await tenantAccess(
    tenantId,
    "settings.manage",
    false,
    async (tx, ctx) => {
      // Fetch user info inside the same transaction — no extra connection
      const user = await tx.user.findUniqueOrThrow({
        where: { id: ctx.userId },
        select: { email: true, appearance: true },
      });
      const branches = await tx.branch.findMany({
        where: { tenantId, active: true },
        orderBy: { name: "asc" },
      });
      const hours = await tx.salonHours.findMany({
        where: { tenantId, branchId: { in: branches.map((b) => b.id) } },
      });
      const services = await tx.service.findMany({
        where: { tenantId, kind: "single" },
        orderBy: { name: "asc" },
        take: 100,
        select: {
          id: true,
          name: true,
          arabicName: true,
          category: true,
          serviceFee: true,
          durationMinutes: true,
          active: true,
          publicVisible: true,
        },
      });
      const employees = await tx.employee.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
        take: 100,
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
          whatsapp: true,
        },
      });
      return { ctx, user, branches, hours, services, employees, tenant };
    },
  );

  const t = data.ctx.tenant;
  const defaultBranchId = data.branches[0]?.id ?? "";

  return (
    <>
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
        <AppearancePicker tenantId={tenantId} current={data.user.appearance} />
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
      <HoursPanel
        tenantId={tenantId}
        branches={data.branches}
        hours={data.hours}
        operate={operate}
        defaultBranchId={defaultBranchId}
      />

      {/* Services */}
      <ServicesPanel
        tenantId={tenantId}
        services={data.services}
        operate={operate}
      />

      {/* Staff */}
      <StaffPanel
        tenantId={tenantId}
        employees={data.employees}
        branches={data.branches}
        operate={operate}
        defaultBranchId={defaultBranchId}
      />

      {/* WhatsApp */}
      <WhatsAppPanel
        tenantId={tenantId}
        whatsapp={data.tenant.whatsapp ?? ""}
        operate={operate}
      />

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
        <p className="notice" style={{ marginTop: 12 }}>
          The Customer App updates automatically when you open/close the shop,
          record Customer In, or complete a service.
        </p>
      </Panel>

      {/* Account */}
      <PasswordPanel
        tenantId={tenantId}
        email={data.user.email}
        operate={operate}
      />
    </>
  );
}
