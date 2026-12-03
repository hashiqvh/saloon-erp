import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { tenantAccess, requireUser } from "@/lib/auth";
import { writable } from "@/lib/permissions";
import { workspaceLinks } from "@/lib/navigation";
import { operate } from "@/app/operations-actions";
import { Shell, Heading, Panel, Field, Hidden } from "./ui";
import { Form } from "./form";
function MutationFields({ tenantId, op }: { tenantId: string; op: string }) {
  return (
    <>
      <Hidden name="tenantId" value={tenantId} />
      <Hidden name="op" value={op} />
      <Hidden name="requestKey" value={randomUUID()} />
    </>
  );
}
export async function SalonServiceEditor({
  tenantId,
  section,
  id,
}: {
  tenantId: string;
  section: string;
  id?: string;
}) {
  const user = await requireUser();
  const data = await tenantAccess(
    tenantId,
    "services.manage",
    false,
    async (tx, ctx) => ({
      ...ctx,
      record:
        section === "edit-treatment" && id
          ? await tx.service.findFirst({
              where: { tenantId, id, kind: "single", active: true },
            })
          : null,
      services:
        section === "new-combo"
          ? await tx.service.findMany({
              where: { tenantId, active: true, kind: "single" },
              orderBy: { name: "asc" },
              take: 500,
            })
          : [],
    }),
  );
  const record = data.record;
  if (section === "edit-treatment" && !record) notFound();
  const title =
    section === "new-combo"
      ? "Create a combo package"
      : record
        ? "Edit treatment"
        : "Add a treatment";
  return (
    <Shell
      name={data.tenant.name}
      user={user.name}
      section="services"
      links={workspaceLinks(tenantId, data.role)}
      color={data.tenant.color}
      appearance={user.appearance}
    >
      <Heading
        eyebrow="TREATMENTS & SERVICES"
        title={title}
        description={
          record ? record.name : "Build your salon’s treatment menu."
        }
      />
      <Link className="secondary" href={`/t/${tenantId}/services`}>
        Back to treatments & services
      </Link>
      {writable(data.tenant) ? (
        <div className="salon-editor">
          {section !== "new-combo" && (
            <Panel
              title={record ? "Treatment details" : "New treatment details"}
              description="Prices exclude tax. Bookings keep a snapshot of the price and duration."
            >
              <Form
                action={operate}
                label={record ? "Save treatment" : "Add treatment"}
              >
                <MutationFields tenantId={tenantId} op="salon.service" />
                {record && <Hidden name="id" value={record.id} />}
                <div className="grid two">
                  <Field
                    label="Treatment name"
                    name="name"
                    value={record?.name}
                  />
                  <Field
                    label="Category"
                    name="category"
                    value={record?.category}
                  />
                  <Field
                    label="Price before tax (AED)"
                    name="price"
                    value={record?.serviceFee.toString()}
                    type="number"
                    min={0}
                  />
                  <Field
                    label="Duration (minutes)"
                    name="durationMinutes"
                    type="number"
                    min={5}
                    max={480}
                    value={record?.durationMinutes ?? 60}
                  />
                </div>
              </Form>
            </Panel>
          )}
          {section === "new-combo" && (
            <Panel
              title="Create a combo package"
              description="Choose treatments and set one combo price. Their durations are added together; one stylist is reserved for the full combo."
            >
              <Form action={operate} label="Create combo">
                <MutationFields tenantId={tenantId} op="salon.combo" />
                <div className="grid two">
                  <Field label="Combo name" name="name" />
                  <Field
                    label="Combo price before tax (AED)"
                    name="price"
                    type="number"
                    min={0}
                  />
                </div>
                <div className="combo-options">
                  {data.services
                    .filter((s) => s.category !== "Combo packages")
                    .map((s) => (
                      <label key={s.id}>
                        <input type="checkbox" name="serviceIds" value={s.id} />
                        {s.name} · {s.durationMinutes} min
                      </label>
                    ))}
                </div>
              </Form>
            </Panel>
          )}
        </div>
      ) : (
        <Panel>
          <p>This workspace is read-only.</p>
        </Panel>
      )}
    </Shell>
  );
}
