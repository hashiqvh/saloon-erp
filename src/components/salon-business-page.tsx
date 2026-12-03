import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { tenantAccess, requireUser } from "@/lib/auth";
import { can, writable, type Permission } from "@/lib/permissions";
import { branchWhere } from "@/lib/operation-access";
import { workspaceLinks } from "@/lib/navigation";
import { outstandingAdvance } from "@/lib/salon-business";
import { today } from "@/lib/finance-ledger";
import { decimal } from "@/lib/billing";
import { Form } from "./form";
import { operate } from "@/app/operations-actions";
import { Shell, Heading, Panel, Field, Hidden, Badge, money } from "./ui";
function Fields({
  tenantId,
  op,
  id,
}: {
  tenantId: string;
  op: string;
  id?: string;
}) {
  return (
    <>
      <Hidden name="tenantId" value={tenantId} />
      <Hidden name="op" value={op} />
      <Hidden name="requestKey" value={randomUUID()} />
      {id && <Hidden name="id" value={id} />}
    </>
  );
}
function Select({
  label,
  name,
  options,
  optional = false,
}: {
  label: string;
  name: string;
  options: { id: string; name: string }[];
  optional?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <select
        name={name}
        aria-label={label}
        required={!optional}
        defaultValue=""
      >
        <option value="" disabled={!optional}>
          Select {label.toLowerCase()}
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
const businessActions = [
  {
    key: "new-wedding",
    section: "weddings",
    title: "New wedding enquiry",
    permission: "appointments.manage" as Permission,
  },
  {
    key: "block-time",
    section: "schedule",
    title: "Block staff time",
    permission: "appointments.manage" as Permission,
  },
  {
    key: "new-product",
    section: "inventory",
    title: "Add product",
    permission: "inventory.manage" as Permission,
  },
  {
    key: "stock-movement",
    section: "inventory",
    title: "Record stock movement",
    permission: "inventory.manage" as Permission,
  },
  {
    key: "request-payroll",
    section: "payroll",
    title: "Request salary or advance",
    permission: "payroll.manage" as Permission,
  },
];
export async function SalonBusinessPage({
  tenantId,
  section,
  action,
}: {
  tenantId: string;
  section: string;
  action?: string;
}) {
  const actionConfig = action
    ? businessActions.find((a) => a.key === action && a.section === section)
    : undefined;
  if (action && !actionConfig) notFound();
  const user = await requireUser();
  const selectedBranch = (await cookies()).get(`branch-${tenantId}`)?.value;
  const permission: Permission =
    section === "inventory"
      ? "inventory.view"
      : section === "payroll"
        ? "payroll.view"
        : section === "whatsapp"
          ? "settings.manage"
          : "appointments.view";
  const data = await tenantAccess(
    tenantId,
    permission,
    false,
    async (tx, ctx) => {
      if (actionConfig && !can(ctx.role, actionConfig.permission))
        throw new Error("You do not have permission for this action");
      const scope: { tenantId: string; branchId?: string | { in: string[] } } =
        { tenantId, ...branchWhere(ctx) };
      const branches = await tx.branch.findMany({
        where: {
          tenantId,
          active: true,
          ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
        },
        orderBy: { name: "asc" },
      });
      if (selectedBranch && branches.some((b) => b.id === selectedBranch))
        scope.branchId = selectedBranch;
      const staff = await tx.employee.findMany({
        where: { ...scope, active: true },
        orderBy: { name: "asc" },
      });
      const items =
        section === "inventory"
          ? await tx.stockItem.findMany({
              where: scope,
              orderBy: { name: "asc" },
            })
          : [];
      const stock =
        section === "inventory"
          ? await tx.stockMovement.groupBy({
              by: ["itemId"],
              where: scope,
              _sum: { quantity: true },
            })
          : [];
      const movements =
        section === "inventory"
          ? await tx.stockMovement.findMany({
              where: scope,
              orderBy: { createdAt: "desc" },
              take: 50,
            })
          : [];
      const weddings =
        section === "weddings"
          ? await tx.weddingBooking.findMany({
              where: scope,
              orderBy: { eventDate: "desc" },
              take: 100,
            })
          : [];
      const clients =
        section === "weddings"
          ? await tx.customer.findMany({
              where: { tenantId, active: true },
              orderBy: { name: "asc" },
              take: 500,
            })
          : [];
      const payroll =
        section === "payroll"
          ? await tx.payrollRecord.findMany({
              where: scope,
              orderBy: { createdAt: "desc" },
              take: 100,
            })
          : [];
      const balances =
        section === "payroll"
          ? await Promise.all(
              staff.map(async (s) => ({
                id: s.id,
                amount: (await outstandingAdvance(tx, tenantId, s.id)).toFixed(
                  2,
                ),
              })),
            )
          : [];
      const accounts =
        section === "payroll"
          ? await tx.moneyAccount.findMany({
              where: { ...scope, active: true, central: false },
            })
          : [];
      const hours =
        section === "schedule"
          ? await tx.salonHours.findMany({ where: scope })
          : [];
      const blocks =
        section === "schedule"
          ? await tx.staffBlock.findMany({
              where: { ...scope, endsAt: { gte: new Date() } },
              orderBy: { startsAt: "asc" },
              take: 100,
            })
          : [];
      const messages =
        section === "whatsapp"
          ? await tx.whatsAppMessage.findMany({
              where: { tenantId },
              select: {
                id: true,
                phone: true,
                status: true,
                attempts: true,
                error: true,
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
              take: 50,
            })
          : [];
      return {
        ...ctx,
        branches,
        staff,
        items,
        stock,
        movements,
        weddings,
        clients,
        payroll,
        balances,
        accounts,
        hours,
        blocks,
        messages,
      };
    },
  );
  const edit = writable(data.tenant);
  const base = `/t/${tenantId}`;
  const titles: Record<string, string> = {
    inventory: "Inventory & products",
    weddings: "Wedding bookings",
    payroll: "Salaries & advances",
    schedule: "Hours & staff availability",
    whatsapp: "WhatsApp booking",
  };
  const descriptions: Record<string, string> = {
    inventory:
      "Know what is on your shelves, what was used and what needs reordering.",
    weddings: "Plan the bridal party and reserve your team’s time.",
    payroll:
      "Request, approve and pay. Track advance balances separately from expenses.",
    schedule: "Set opening hours and block stylist breaks, leave and time off.",
    whatsapp:
      "A connected business number turns enquiries into confirmed appointments.",
  };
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
          eyebrow="SALON OPERATIONS"
          title={actionConfig?.title ?? titles[section]}
          description={descriptions[section]}
        />
        {!actionConfig && edit && (
          <div className="page-actions">
            {businessActions
              .filter(
                (a) => a.section === section && can(data.role, a.permission),
              )
              .map((a, i) => (
                <Link
                  key={a.key}
                  className={i === 0 ? "primary" : "secondary"}
                  href={`${base}/${section}?action=${a.key}`}
                >
                  {a.title}
                </Link>
              ))}
          </div>
        )}
      </div>
      {actionConfig ? (
        <>
          <Link className="secondary" href={`${base}/${section}`}>
            Back to {titles[section].toLowerCase()}
          </Link>
          {edit ? (
            <div className="salon-editor">
              {action === "new-wedding" && (
                <Panel title="New wedding enquiry">
                  <Form action={operate} label="Create wedding booking">
                    <Fields tenantId={tenantId} op="wedding.create" />
                    <div className="grid two">
                      <Select
                        label="Branch"
                        name="branchId"
                        options={data.branches}
                      />
                      <Select
                        label="Client"
                        name="customerId"
                        options={data.clients}
                      />
                      <Field label="Event date" name="eventDate" type="date" />
                      <Field
                        label="Ready by (Dubai)"
                        name="readyAt"
                        type="time"
                      />
                      <Field label="Venue" name="venue" />
                      <Field
                        label="Party size"
                        name="guests"
                        type="number"
                        min={1}
                        value={1}
                      />
                      <Field
                        label="Package estimate (AED)"
                        name="estimate"
                        type="number"
                        min={0}
                      />
                      <Field
                        label="Services, trial and special requirements"
                        name="notes"
                        required={false}
                      />
                    </div>
                  </Form>
                </Panel>
              )}
              {action === "block-time" && (
                <Panel title="Block staff time">
                  <Form action={operate} label="Block time">
                    <Fields tenantId={tenantId} op="schedule.block" />
                    <div className="grid two">
                      <Select
                        label="Stylist"
                        name="employeeId"
                        options={data.staff}
                      />
                      <Field
                        label="Start (Dubai)"
                        name="startsAt"
                        type="datetime-local"
                      />
                      <Field
                        label="End (Dubai)"
                        name="endsAt"
                        type="datetime-local"
                      />
                      <Field label="Reason" name="reason" />
                    </div>
                  </Form>
                </Panel>
              )}
              {action === "new-product" && (
                <Panel title="Add product">
                  <Form action={operate} label="Add product">
                    <Fields tenantId={tenantId} op="stock.item" />
                    <Select
                      label="Branch"
                      name="branchId"
                      options={data.branches}
                    />
                    <Field label="Product name" name="name" />
                    <Field label="SKU" name="sku" />
                    <Field label="Unit" name="unit" value="piece" />
                    <Field
                      label="Retail price (AED)"
                      name="retailPrice"
                      type="number"
                      min={0}
                    />
                    <Field
                      label="Reorder level"
                      name="reorderLevel"
                      type="number"
                      min={0}
                      value={5}
                    />
                  </Form>
                </Panel>
              )}
              {action === "stock-movement" && (
                <Panel title="Record stock movement">
                  <Form action={operate} label="Record movement">
                    <Fields tenantId={tenantId} op="stock.move" />
                    <Select
                      label="Product"
                      name="itemId"
                      options={data.items.map((i) => ({
                        id: i.id,
                        name: `${i.name} · ${data.branches.find((b) => b.id === i.branchId)?.name}`,
                      }))}
                    />
                    <Select
                      label="Movement"
                      name="kind"
                      options={[
                        { id: "received", name: "Received / opening stock" },
                        { id: "used", name: "Used in treatment" },
                        { id: "sold", name: "Retail sale" },
                        { id: "adjustment", name: "Count correction" },
                      ]}
                    />
                    <Field
                      label="Signed quantity (+ received, − used/sold)"
                      name="quantity"
                      type="number"
                    />
                    <Field
                      label="Date"
                      name="date"
                      type="date"
                      value={today()}
                    />
                    <Field label="Reason / invoice reference" name="reason" />
                    <p>
                      Stock movements do not collect money. Record retail sales
                      in Invoices and supplier purchases in Expenses.
                    </p>
                  </Form>
                </Panel>
              )}
              {action === "request-payroll" && (
                <Panel title="Request salary or advance">
                  <Form action={operate} label="Submit for approval">
                    <Fields tenantId={tenantId} op="payroll.request" />
                    <div className="grid two">
                      <Select
                        label="Employee"
                        name="employeeId"
                        options={data.staff}
                      />
                      <Select
                        label="Type"
                        name="kind"
                        options={[
                          { id: "advance", name: "Salary advance" },
                          { id: "salary", name: "Monthly salary" },
                        ]}
                      />
                      <Field
                        label="Salary month"
                        name="period"
                        type="month"
                        value={today().slice(0, 7)}
                      />
                      <Field
                        label="Gross amount (AED)"
                        name="gross"
                        type="number"
                        min={0}
                      />
                      <Field
                        label="Advance deduction (salary only)"
                        name="deduction"
                        type="number"
                        min={0}
                        value={0}
                      />
                      <Field label="Reason / reference" name="reason" />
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
        </>
      ) : (
        <>
          {section === "inventory" && (
            <>
              <Panel title="Stock on hand">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Branch</th>
                        <th>Available</th>
                        <th>Reorder at</th>
                        <th>Retail price</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((i) => {
                        const qty = decimal(
                          data.stock.find((s) => s.itemId === i.id)?._sum
                            .quantity ?? 0,
                        );
                        return (
                          <tr key={i.id}>
                            <td>
                              <strong>{i.name}</strong>
                              <small className="salon-sub">{i.sku}</small>
                            </td>
                            <td>
                              {
                                data.branches.find((b) => b.id === i.branchId)
                                  ?.name
                              }
                            </td>
                            <td>
                              {qty.toFixed(3)} {i.unit}
                            </td>
                            <td>{i.reorderLevel.toString()}</td>
                            <td>{money(Number(i.retailPrice))}</td>
                            <td>
                              <Badge
                                tone={
                                  qty.lte(i.reorderLevel) ? "orange" : "green"
                                }
                              >
                                {qty.lte(i.reorderLevel)
                                  ? "Reorder"
                                  : "In stock"}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!data.items.length && (
                  <p>
                    No products yet. Add a product, then receive its opening
                    stock.
                  </p>
                )}
              </Panel>

              <Panel title="Recent stock movements">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Product</th>
                        <th>Quantity</th>
                        <th>Movement</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.movements.map((m) => (
                        <tr key={m.id}>
                          <td>{m.date}</td>
                          <td>
                            {data.items.find((i) => i.id === m.itemId)?.name}
                          </td>
                          <td>{m.quantity.toString()}</td>
                          <td>{m.kind}</td>
                          <td>{m.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </>
          )}
          {section === "weddings" && (
            <>
              <Panel title="Bridal diary">
                {data.weddings.map((w) => (
                  <article className="business-detail" key={w.id}>
                    <h2>
                      {data.clients.find((c) => c.id === w.customerId)?.name} ·{" "}
                      {w.eventDate}
                    </h2>
                    <p>
                      {w.guests} guests · Ready by {w.readyAt} · {w.venue} ·
                      Estimate {money(Number(w.estimate))}
                    </p>
                    <Badge>{w.status}</Badge>
                    <p>{w.notes}</p>
                    <Link
                      className="secondary"
                      href={`${base}/appointments?date=${w.eventDate}#new-appointment`}
                    >
                      Reserve stylist appointments
                    </Link>
                    {edit &&
                      can(data.role, "appointments.manage") &&
                      ["inquiry", "confirmed"].includes(w.status) && (
                        <Form action={operate} label="Update wedding">
                          <Fields
                            tenantId={tenantId}
                            op="wedding.status"
                            id={w.id}
                          />
                          <Select
                            label="Wedding status"
                            name="status"
                            options={(w.status === "inquiry"
                              ? ["confirmed", "cancelled"]
                              : ["completed", "cancelled"]
                            ).map((id) => ({ id, name: id }))}
                          />
                        </Form>
                      )}
                  </article>
                ))}
                {!data.weddings.length && <p>No wedding bookings yet.</p>}
                <p>
                  Confirm after reserving the stylists. Collect deposits through
                  Payments and issue the client’s invoice through Invoices; the
                  estimate here is not a payment.
                </p>
              </Panel>
            </>
          )}
          {section === "payroll" && (
            <>
              <Panel title="Outstanding staff advances">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Branch</th>
                        <th>Outstanding advance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.staff.map((s) => (
                        <tr key={s.id}>
                          <td>{s.name}</td>
                          <td>
                            {
                              data.branches.find((b) => b.id === s.branchId)
                                ?.name
                            }
                          </td>
                          <td>
                            {money(
                              Number(
                                data.balances.find((b) => b.id === s.id)
                                  ?.amount ?? 0,
                              ),
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel title="Salary & advance requests">
                {data.payroll.map((p) => (
                  <details className="business-detail" key={p.id}>
                    <summary>
                      {data.staff.find((s) => s.id === p.employeeId)?.name ??
                        "Employee"}{" "}
                      · {p.kind} · {p.period} · {money(Number(p.net))}{" "}
                      <Badge>{p.status}</Badge>
                    </summary>
                    <p>
                      Gross {money(Number(p.gross))} · Advance deduction{" "}
                      {money(Number(p.deduction))} · Net {money(Number(p.net))}
                    </p>
                    <p>
                      {p.reason}
                      {p.paidOn ? ` · Paid ${p.paidOn}` : ""}
                    </p>
                    {p.reviewReason && <p>Review: {p.reviewReason}</p>}
                    {edit &&
                      can(data.role, "payroll.approve") &&
                      p.status === "submitted" && (
                        <Form action={operate} label="Review request">
                          <Fields
                            tenantId={tenantId}
                            op="payroll.review"
                            id={p.id}
                          />
                          <Select
                            label="Decision"
                            name="status"
                            options={[
                              { id: "approved", name: "Approve" },
                              { id: "rejected", name: "Reject" },
                            ]}
                          />
                          <Field label="Review reason" name="reason" />
                          {data.role.owner && (
                            <label>
                              <input
                                type="checkbox"
                                name="ownerOverride"
                                value="true"
                              />{" "}
                              Explicit owner override for my own request
                            </label>
                          )}
                        </Form>
                      )}
                    {edit &&
                      can(data.role, "payroll.manage") &&
                      p.status === "approved" && (
                        <Form
                          action={operate}
                          label="Record payment"
                          confirmMessage="Record this salary or advance payment? This creates an immutable cash/bank movement."
                        >
                          <Fields
                            tenantId={tenantId}
                            op="payroll.pay"
                            id={p.id}
                          />
                          <Select
                            label="Payment account"
                            name="accountId"
                            options={data.accounts.filter(
                              (a) => a.branchId === p.branchId,
                            )}
                          />
                          <Field
                            label="Payment date"
                            name="date"
                            type="date"
                            value={today()}
                          />
                        </Form>
                      )}
                  </details>
                ))}
                {!data.payroll.length && <p>No payroll requests yet.</p>}
                <p>
                  Salary advances are recoverable balances. Only paid advances
                  can be deducted. Payment obeys account, cash-shift and
                  closed-period controls. This is a payment register, not
                  statutory payroll or WPS processing.
                </p>
              </Panel>
            </>
          )}
          {section === "schedule" && (
            <>
              <Panel title="Branch opening hours">
                {data.branches.map((b) => {
                  const h = data.hours.find((h) => h.branchId === b.id);
                  const time = (m: number) =>
                    `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
                  return (
                    <details key={b.id} className="business-detail">
                      <summary>
                        {b.name} · {time(h?.openMinute ?? 540)}–
                        {time(h?.closeMinute ?? 1260)}
                      </summary>
                      {edit && can(data.role, "appointments.manage") && (
                        <Form action={operate} label="Save hours">
                          <Fields tenantId={tenantId} op="schedule.hours" />
                          <Hidden name="branchId" value={b.id} />
                          <Field
                            label="Opening time"
                            name="open"
                            type="time"
                            value={time(h?.openMinute ?? 540)}
                          />
                          <Field
                            label="Closing time"
                            name="close"
                            type="time"
                            value={time(h?.closeMinute ?? 1260)}
                          />
                          <p>Closed weekdays</p>
                          <div className="combo-options">
                            {[
                              "Sunday",
                              "Monday",
                              "Tuesday",
                              "Wednesday",
                              "Thursday",
                              "Friday",
                              "Saturday",
                            ].map((d, i) => (
                              <label key={d}>
                                <input
                                  type="checkbox"
                                  name="closedWeekdays"
                                  value={i}
                                  defaultChecked={h?.closedWeekdays.includes(i)}
                                />
                                {d}
                              </label>
                            ))}
                          </div>
                          <p>
                            Existing appointments stay reserved when hours
                            change; new bookings follow the new hours.
                          </p>
                        </Form>
                      )}
                    </details>
                  );
                })}
              </Panel>

              <Panel title="Upcoming blocked time">
                {data.blocks.map((b) => (
                  <div className="business-detail" key={b.id}>
                    <strong>
                      {data.staff.find((s) => s.id === b.employeeId)?.name}
                    </strong>
                    <p>
                      {b.startsAt.toLocaleString("en-GB", {
                        timeZone: "Asia/Dubai",
                      })}{" "}
                      –{" "}
                      {b.endsAt.toLocaleString("en-GB", {
                        timeZone: "Asia/Dubai",
                      })}{" "}
                      · {b.reason}
                    </p>
                    {edit && can(data.role, "appointments.manage") && (
                      <Form action={operate} label="Remove block">
                        <Fields
                          tenantId={tenantId}
                          op="schedule.unblock"
                          id={b.id}
                        />
                      </Form>
                    )}
                  </div>
                ))}
                {!data.blocks.length && <p>No upcoming time off recorded.</p>}
              </Panel>
            </>
          )}
          {section === "whatsapp" && (
            <>
              <Panel title="Connect WhatsApp Business">
                <Badge tone="orange">Requires Meta account setup</Badge>
                <p>
                  The booking flow supports treatment and combo selection, date
                  selection, available staff slots, confirmation and
                  duplicate-message protection.
                </p>
                <ol>
                  <li>
                    Create a Meta business app and connect a WhatsApp Business
                    number.
                  </li>
                  <li>
                    Configure the phone-number mapping, tenant service user and
                    token on the server using docs/WHATSAPP.md.
                  </li>
                  <li>
                    Register the HTTPS webhook at /api/whatsapp and run the
                    WhatsApp worker.
                  </li>
                  <li>
                    Send BOOK from a test customer phone and complete a booking
                    before enabling customer use.
                  </li>
                </ol>
                <p>
                  Until connected, record WhatsApp enquiries through
                  Appointments using “WhatsApp (staff assisted)”.
                </p>
                <Link className="secondary" href={`${base}/appointments`}>
                  Open appointment book
                </Link>
              </Panel>
              <Panel title="Recent message processing">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Received</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>Attempts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.messages.map((m) => (
                        <tr key={m.id}>
                          <td>
                            {m.createdAt.toLocaleString("en-GB", {
                              timeZone: "Asia/Dubai",
                            })}
                          </td>
                          <td>{m.phone}</td>
                          <td>{m.status}</td>
                          <td>{m.attempts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!data.messages.length && <p>No WhatsApp messages received.</p>}
              </Panel>
            </>
          )}
        </>
      )}
    </Shell>
  );
}
