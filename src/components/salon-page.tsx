import { BookingForm } from "./booking-form";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { CalendarDays, Scissors, Users, Plus, Clock3 } from "lucide-react";
import { tenantAccess, requireUser } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { branchWhere, checkBranch } from "@/lib/operation-access";
import { workspaceLinks } from "@/lib/navigation";
import { appointmentTransitions } from "@/lib/salon-operations";
import { operate } from "@/app/operations-actions";
import {
  Shell,
  Heading,
  Panel,
  Stats,
  Badge,
  Hidden,
  Field,
  money,
} from "./ui";
import { Form } from "./form";
const labels: Record<string, string> = {
  booked: "Booked",
  arrived: "Arrived",
  in_service: "In service",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};
const time = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
function MutationFields({ tenantId, op }: { tenantId: string; op: string }) {
  return (
    <>
      <Hidden name="tenantId" value={tenantId} />
      <Hidden name="op" value={op} />
      <Hidden name="requestKey" value={randomUUID()} />
    </>
  );
}
export async function SalonPage({
  tenantId,
  section,
  query,
}: {
  tenantId: string;
  section: string;
  query: { date?: string; branch?: string; q?: string };
}) {
  const user = await requireUser();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(query.date ?? "") &&
    !isNaN(Date.parse(query.date!))
      ? query.date!
      : today;
  const start = new Date(`${day}T00:00:00+04:00`),
    end = new Date(start.getTime() + 86400000);
  const data = await tenantAccess(
    tenantId,
    section === "services"
      ? "services.view"
      : section === "appointments"
        ? "appointments.view"
        : "dashboard.view",
    false,
    async (tx, ctx) => {
      if (query.branch) await checkBranch(tx, ctx, query.branch);
      const scope = {
        tenantId,
        ...branchWhere(ctx),
        ...(query.branch ? { branchId: query.branch } : {}),
      };
      const viewAppointments = can(ctx.role, "appointments.view");
      const appointments = viewAppointments
        ? await tx.appointment.findMany({
            where: { ...scope, startsAt: { gte: start, lt: end } },
            orderBy: { startsAt: "asc" },
            take: 500,
          })
        : [];
      const manage = can(ctx.role, "appointments.manage");
      const [branches, services, clients, staff] = await Promise.all([
        tx.branch.findMany({
          where: {
            tenantId,
            active: true,
            ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
          },
          orderBy: { name: "asc" },
        }),
        can(ctx.role, "services.view") || manage
          ? tx.service.findMany({
              where: { tenantId, active: true, kind: "single" },
              orderBy: { name: "asc" },
              take: 500,
            })
          : [],
        tx.customer.findMany({
          where: {
            tenantId,
            ...(!manage
              ? { id: { in: appointments.map((a) => a.customerId) } }
              : {}),
          },
          orderBy: { name: "asc" },
          take: 500,
        }),
        tx.employee.findMany({
          where: { ...scope, active: true },
          orderBy: { name: "asc" },
          take: 500,
        }),
      ]);
      const weddings = manage
        ? await tx.weddingBooking.findMany({
            where: { ...scope, status: { in: ["inquiry", "confirmed"] } },
            orderBy: { eventDate: "asc" },
            take: 100,
          })
        : [];
      return {
        weddings,
        ...ctx,
        appointments,
        branches,
        services,
        clients,
        staff,
        viewAppointments,
      };
    },
  );
  const editable = writable(data.tenant),
    manage = editable && can(data.role, "appointments.manage");
  const servicesManage = editable && can(data.role, "services.manage");
  const active = data.appointments.filter(
    (a) => !["cancelled", "no_show"].includes(a.status),
  );
  const base = `/t/${tenantId}`;
  return (
    <Shell
      name={data.tenant.name}
      user={user.name}
      section={section}
      links={workspaceLinks(tenantId, data.role)}
      color={data.tenant.color}
      appearance={user.appearance}
    >
      <div className="salon-heading">
        <Heading
          eyebrow="SALON & BEAUTY"
          title={
            section === "services"
              ? "Treatments & services"
              : section === "appointments"
                ? "Appointment book"
                : "A little care. A beautifully organised day."
          }
          description={
            section === "services"
              ? "Your treatment menu, prices and time with every client."
              : "Your salon, your team and every appointment — all in one place."
          }
        />
        {section !== "services" && manage && (
          <a className="primary" href="#new-appointment">
            <Plus size={17} /> New appointment
          </a>
        )}
      </div>
      {section !== "services" ? (
        <>
          <div className="salon-datebar">
            <div>
              <CalendarDays size={18} />
              <strong>
                {new Intl.DateTimeFormat("en-GB", {
                  timeZone: "Asia/Dubai",
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }).format(start)}
              </strong>
              <span className="muted">Dubai time</span>
            </div>
            <form method="get">
              <label className="sr-only" htmlFor="date">
                Appointment date
              </label>
              <input id="date" name="date" type="date" defaultValue={day} />
              {query.branch && <Hidden name="branch" value={query.branch} />}
              <button className="secondary">View day</button>
            </form>
          </div>
          <Stats
            items={[
              {
                label: "Appointments",
                value: data.viewAppointments ? active.length : "—",
                note: "On the selected day",
              },
              {
                label: "Checked in",
                value: data.viewAppointments
                  ? active.filter((a) =>
                      ["arrived", "in_service"].includes(a.status),
                    ).length
                  : "—",
                note: "Arrived or in service",
              },
              {
                label: "Completed",
                value: data.viewAppointments
                  ? active.filter((a) => a.status === "completed").length
                  : "—",
                note: "Treatments finished",
              },
              {
                label: "Team available",
                value: data.staff.length,
                note: "Active team members in scope",
              },
            ]}
          />
          <div className="salon-workspace">
            <Panel
              title="The appointment book"
              description="One calm view of your salon’s day."
            >
              {data.viewAppointments ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Client & treatment</th>
                        <th>Stylist</th>
                        <th>Status</th>
                        <th>Next step</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.appointments.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <strong>{time(a.startsAt)}</strong>
                            <small className="salon-sub">
                              until {time(a.endsAt)}
                            </small>
                          </td>
                          <td>
                            <Link href={`${base}/customers?id=${a.customerId}`}>
                              <strong>
                                {data.clients.find((c) => c.id === a.customerId)
                                  ?.name ?? "Client"}
                              </strong>
                            </Link>
                            <small className="salon-sub">{a.serviceName}</small>
                          </td>
                          <td>
                            {data.staff.find((s) => s.id === a.employeeId)
                              ?.name ?? "Former team member"}
                            <small className="salon-sub">
                              {
                                data.branches.find((b) => b.id === a.branchId)
                                  ?.name
                              }
                            </small>
                          </td>
                          <td>
                            <Badge
                              tone={
                                ["cancelled", "no_show"].includes(a.status)
                                  ? "gray"
                                  : "green"
                              }
                            >
                              {labels[a.status]}
                            </Badge>
                          </td>
                          <td>
                            {manage &&
                            appointmentTransitions[a.status]?.length > 0 ? (
                              <Form
                                action={operate}
                                label="Update"
                                className="salon-status"
                              >
                                <MutationFields
                                  tenantId={tenantId}
                                  op="appointment.status"
                                />
                                <Hidden name="id" value={a.id} />
                                <label>
                                  <span className="sr-only">
                                    Next status for{" "}
                                    {data.clients.find(
                                      (c) => c.id === a.customerId,
                                    )?.name ?? "client"}
                                  </span>
                                  <select name="status">
                                    {appointmentTransitions[a.status].map(
                                      (s) => (
                                        <option key={s} value={s}>
                                          {labels[s]}
                                        </option>
                                      ),
                                    )}
                                  </select>
                                </label>
                              </Form>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.appointments.length && (
                    <div className="salon-empty">
                      <CalendarDays size={32} />
                      <h3>A fresh page for your day</h3>
                      <p>
                        No appointments for this date. Book a client to get
                        started.
                      </p>
                    </div>
                  )}
                  {data.appointments.length === 500 && (
                    <p>
                      Showing the first 500 appointments. Filter by branch to
                      narrow the list.
                    </p>
                  )}
                </div>
              ) : (
                <p>Your role does not include access to appointments.</p>
              )}
            </Panel>
            <aside className="salon-aside">
              <Panel
                title="Your team"
                description="People behind the good hair days."
              >
                {data.staff.map((s, i) => (
                  <div className="salon-person" key={s.id}>
                    <span className={`salon-avatar tone-${i % 3}`}>
                      {s.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <div>
                      <strong>{s.name}</strong>
                      <small className="salon-sub">{s.jobTitle}</small>
                    </div>
                    <Badge>
                      {active.filter((a) => a.employeeId === s.id).length}{" "}
                      booked
                    </Badge>
                  </div>
                ))}
                {!data.staff.length && (
                  <p>
                    Add your stylists in Team & stylists to start scheduling.
                  </p>
                )}
              </Panel>
              <div className="salon-tip">
                <Scissors size={24} />
                <h3>Make room for your next regular.</h3>
                <p>
                  Build your treatment menu, add your team, and give every
                  client their own time.
                </p>
                <Link href={`${base}/services`}>Explore your services</Link>
              </div>
            </aside>
          </div>
          {manage && (
            <Panel
              title="Book an appointment"
              description="Select a treatment, choose a free slot and record the booking source. All times are Asia/Dubai."
            >
              <div id="new-appointment" />
              <BookingForm
                tenantId={tenantId}
                requestKey={randomUUID()}
                day={day}
                branches={data.branches.map((b) => ({
                  id: b.id,
                  name: b.name,
                }))}
                clients={data.clients.map((c) => ({ id: c.id, name: c.name }))}
                staff={data.staff.map((e) => ({
                  id: e.id,
                  name: e.name,
                  branchId: e.branchId,
                }))}
                services={data.services.map((s) => ({
                  id: s.id,
                  name: s.name,
                  durationMinutes: s.durationMinutes,
                  price: s.serviceFee.toFixed(2),
                }))}
                weddings={data.weddings.map((w) => ({
                  id: w.id,
                  branchId: w.branchId,
                  name: `${data.clients.find((c) => c.id === w.customerId)?.name ?? "Wedding"} · ${w.eventDate}`,
                }))}
              />

              <p className="muted">
                Booking reserves time only. Create an invoice in Invoices and
                record payment through Payments. Catalog and client selectors
                show up to 500 records.
              </p>
            </Panel>
          )}
        </>
      ) : (
        <>
          <Stats
            items={[
              {
                label: "Treatments",
                value: data.services.length,
                note: "Active single services",
              },
              {
                label: "Categories",
                value: new Set(data.services.map((s) => s.category)).size,
                note: "Your treatment specialities",
              },
              {
                label: "Booking timezone",
                value: "Dubai",
                note: "Asia/Dubai · UTC+04:00",
              },
            ]}
          />
          <div className="salon-service-grid">
            {data.services.map((s) => (
              <Panel key={s.id}>
                <div className="salon-service-icon">
                  <Scissors size={21} />
                </div>
                <span className="salon-eyebrow">{s.category}</span>
                <h2>{s.name}</h2>
                <div className="salon-service-meta">
                  <span>
                    <Clock3 size={15} />
                    {s.durationMinutes} min
                  </span>
                  <strong>{money(Number(s.serviceFee))}</strong>
                </div>
                {servicesManage && (
                  <details>
                    <summary>Edit treatment</summary>
                    <Form action={operate} label="Save treatment">
                      <MutationFields tenantId={tenantId} op="salon.service" />
                      <Hidden name="id" value={s.id} />
                      <Field
                        label="Treatment name"
                        name="name"
                        value={s.name}
                      />
                      <Field
                        label="Category"
                        name="category"
                        value={s.category}
                      />
                      <Field
                        label="Price before tax (AED)"
                        name="price"
                        type="number"
                        min={0}
                        value={s.serviceFee.toString()}
                      />
                      <Field
                        label="Duration (minutes)"
                        name="durationMinutes"
                        type="number"
                        min={5}
                        max={480}
                        value={s.durationMinutes}
                      />
                    </Form>
                  </details>
                )}
              </Panel>
            ))}
          </div>
          {!data.services.length && (
            <Panel>
              <div className="salon-empty">
                <Scissors size={32} />
                <h3>Your treatment menu starts here</h3>
                <p>
                  Add a haircut, facial, manicure or any service your salon
                  offers.
                </p>
              </div>
            </Panel>
          )}
          {servicesManage && (
            <Panel
              title="Add a treatment"
              description="Prices exclude tax. Bookings keep a snapshot of the price and duration."
            >
              <Form action={operate} label="Add treatment">
                <MutationFields tenantId={tenantId} op="salon.service" />
                <div className="grid two">
                  <Field label="Treatment name" name="name" />
                  <Field label="Category" name="category" />
                  <Field
                    label="Price before tax (AED)"
                    name="price"
                    type="number"
                    min={0}
                  />
                  <Field
                    label="Duration (minutes)"
                    name="durationMinutes"
                    type="number"
                    min={5}
                    max={480}
                    value={60}
                  />
                </div>
              </Form>
            </Panel>
          )}
          {servicesManage && (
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
        </>
      )}
    </Shell>
  );
}
