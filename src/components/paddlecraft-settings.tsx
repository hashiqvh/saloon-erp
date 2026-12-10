import { tenantAccess } from "@/lib/auth";
import { Panel, Field, Hidden, Badge } from "./common-ui";
import { Form } from "./form";
import { Heading } from "./common-ui";
import { mutate } from "@/app/actions";
import { operate } from "@/app/operations-actions";
import { AppearancePicker } from "./appearance-picker";
import { SettingsBody } from "./settings-body";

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
      const user = await tx.user.findUniqueOrThrow({
        where: { id: ctx.userId },
        select: { email: true, appearance: true },
      });
      const branches = await tx.branch.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
      });
      const hours = await tx.salonHours.findMany({
        where: { tenantId, branchId: { in: branches.map((b) => b.id) } },
      });
      const bookingSettings = await tx.bookingSettings.findMany({
        where: { tenantId },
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
          customDomain: true,
        },
      });
      return { ctx, user, branches, hours, services, employees, tenant, bookingSettings };
    },
  );

  const t = data.ctx.tenant;

  // Server-rendered nodes passed down to client shell
  const profileFormNode = (
    <Form action={mutate} className="grid-form">
      <Hidden name="op" value="branding.save" />
      <Hidden name="tenantId" value={tenantId} />
      <Field label="Salon name" name="name" value={data.tenant.name} />
      <Field label="Name (secondary language)" name="arabicName" value={data.tenant.arabicName} required={false} />
      <Field label="Phone" name="phone" value={data.tenant.phone} required={false} />
      <Field label="Email" name="email" value={data.tenant.email} type="email" required={false} />
      <Field label="Address" name="address" value={data.tenant.address} required={false} />
      <Field label="Footer / terms" name="footer" value={data.tenant.footer} required={false} />
      <label className="field">
        Brand color
        <input name="color" type="color" defaultValue={t.color} />
      </label>
    </Form>
  );

  const appearanceNode = (
    <AppearancePicker tenantId={tenantId} current={data.user.appearance} />
  );

  return (
    <>
      <Heading
        eyebrow={`${t.name.toUpperCase()} / SETTINGS`}
        title="Settings"
      >
        <Badge>{data.ctx.role.name}</Badge>
      </Heading>

      <SettingsBody
        tenantId={tenantId}
        tenant={{
          name: data.tenant.name,
          arabicName: data.tenant.arabicName,
          phone: data.tenant.phone,
          email: data.tenant.email,
          address: data.tenant.address,
          footer: data.tenant.footer,
          color: data.tenant.color,
          slug: data.tenant.slug,
          whatsapp: data.tenant.whatsapp,
          customDomain: data.tenant.customDomain,
        }}
        branches={data.branches.map((b) => ({
          id: b.id,
          name: b.name,
          address: b.address,
          phone: b.phone,
          active: b.active,
          minWaitMinutes: (b as { minWaitMinutes?: number }).minWaitMinutes ?? 3,
        }))}
        hours={data.hours.map((h) => ({
          id: h.id,
          branchId: h.branchId,
          openMinute: h.openMinute,
          closeMinute: h.closeMinute,
          closedWeekdays: h.closedWeekdays,
        }))}
        services={data.services.map((s) => ({
          id: s.id,
          name: s.name,
          arabicName: s.arabicName,
          category: s.category,
          serviceFee: s.serviceFee.toString(),
          durationMinutes: s.durationMinutes,
          active: s.active,
          publicVisible: s.publicVisible,
        }))}
        employees={data.employees.map((e) => ({
          id: e.id,
          name: e.name,
          jobTitle: e.jobTitle,
          branchId: e.branchId,
          phone: e.phone,
          email: e.email,
          active: e.active,
        }))}
        bookingSettings={data.bookingSettings.map((bs) => ({
          branchId: bs.branchId,
          onlineBookingEnabled: bs.onlineBookingEnabled,
          advanceDays: bs.advanceDays,
          sameDayEnabled: bs.sameDayEnabled,
          slotIntervalMinutes: bs.slotIntervalMinutes,
          bufferMinutes: bs.bufferMinutes,
          autoConfirm: bs.autoConfirm,
        }))}
        userEmail={data.user.email}
        userAppearance={data.user.appearance}
        operate={operate}
        AppearancePickerNode={appearanceNode}
        ProfileFormNode={profileFormNode}
      />
    </>
  );
}
