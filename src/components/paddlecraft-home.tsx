import { tenantAccess, requireUser } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { dashboardStats } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { operate } from "@/app/operations-actions";
import { randomUUID } from "node:crypto";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Heading, Panel, Stats, Badge, Hidden } from "./ui";
import { Form } from "./form";
import { ShopToggle } from "./shop-toggle";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import {
  ExternalLink,
} from "lucide-react";

function Fields({ tenantId, branchId, op }: { tenantId: string; branchId: string; op: string }) {
  return (
    <>
      <Hidden name="tenantId" value={tenantId} />
      <Hidden name="op" value={op} />
      <Hidden name="branchId" value={branchId} />
      <Hidden name="requestKey" value={randomUUID()} />
    </>
  );
}

const activityLabels: Record<string, string> = {
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  service_complete: "Service completed",
  page_view: "Public page viewed",
};

export async function PaddlecraftHome({
  tenantId,
  branchId,
}: {
  tenantId: string;
  branchId?: string;
}) {
  const user = await requireUser();
  const data = await tenantAccess(tenantId, "dashboard.view", false, async (tx, ctx) => {
    const branches = await tx.branch.findMany({
      where: {
        tenantId,
        active: true,
        ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
      },
      orderBy: { name: "asc" },
    });

    const selectedBranch =
      branches.find((b) => b.id === branchId) ?? branches[0];

    const stats = selectedBranch
      ? await dashboardStats(db, tenantId, selectedBranch.id)
      : null;

    const tenantSlug = ctx.tenant.slug;

    return {
      ctx,
      branches,
      selectedBranch,
      stats,
      tenantSlug,
      editable: writable(ctx.tenant),
      canManageShop: can(ctx.role, "settings.manage"),
    };
  });

  const links = paddlecraftLinks(tenantId, data.ctx.role);
  const { selectedBranch, stats, branches } = data;

  return (
    <PaddlecraftShell
      tenantId={tenantId}
      name={data.ctx.tenant.name}
      user={user.name}
      appearance={user.appearance}
      section="paddlecraft-home"
      links={links}
      color={data.ctx.tenant.color}
      logo={data.ctx.tenant.logo ? `/t/${tenantId}/logo` : undefined}
    >
      <Heading
        eyebrow={`${data.ctx.tenant.name.toUpperCase()} / WAITHERE`}
        title="Home"
      >
        <Badge tone={stats?.shopStatus === "open" ? "green" : "neutral"}>
          {stats?.shopStatus === "open" ? "Open" : "Closed"}
        </Badge>
      </Heading>

      {!data.editable && (
        <p className="notice warning">
          Subscription expired — workspace is read-only.
        </p>
      )}

      {/* Branch selector if multiple */}
      {branches.length > 1 && (
        <div className="filter-row">
          {branches.map((b) => (
            <a
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-home?branch=${b.id}`}
              className={b.id === selectedBranch?.id ? "filter-chip active" : "filter-chip"}
            >
              {b.name}
            </a>
          ))}
        </div>
      )}

      {selectedBranch && stats ? (
        <>
          {/* Shop open/close control */}
          <ShopToggle
            tenantId={tenantId}
            branchId={selectedBranch.id}
            status={stats.shopStatus}
            reopenAt={stats.reopenAt?.toISOString() ?? null}
            closedReason={stats.closedReason}
            canManage={data.canManageShop}
            editable={data.editable}
          />

          {/* Stats */}
          <Stats
            items={[
              {
                label: "Waiting",
                value: stats.queueWaiting,
                note: stats.queueWaiting === 1 ? "customer in queue" : "customers in queue",
              },
              {
                label: "Served today",
                value: stats.customersServedToday,
                note: "completed services",
              },
              {
                label: "Sales today",
                value: `₹${stats.todaySales}`,
                note: "collected",
              },
              {
                label: "Page views",
                value: stats.pageViewsToday,
                note: "today on WaitHere",
              },
            ]}
          />

          {/* Quick actions */}
          <Panel title="Quick actions" description="One-tap operations for walk-in customers">
            <div className="quick-action-grid">
              {/* Customer In */}
              <Form
                action={operate}
                label="Customer In"
                variant="primary"
                resetFieldsOnSuccess={true}
              >
                <Fields tenantId={tenantId} branchId={selectedBranch.id} op="queue.customerIn" />
              </Form>

              {/* Service Complete (requires amount) */}
              <ServiceCompleteDialog
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
            </div>
          </Panel>

          {/* WaitHere Customer App shortcut */}
          <Panel title="WaitHere Customer App">
            <p>
              Customers can see your live queue and availability at:
            </p>
            <a
              href={`/api/waithere/${data.tenantSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary"
            >
              View public salon page <ExternalLink size={14} aria-hidden="true" />
            </a>
          </Panel>

          {/* Recent activity */}
          <Panel title="Recent activity">
            {stats.recentActivity.length === 0 ? (
              <p className="empty">No activity recorded yet today.</p>
            ) : (
              <ul className="activity-list">
                {stats.recentActivity.map((a) => (
                  <li key={a.id} className="activity-pill">
                    <span className="activity-pill-dot" aria-hidden="true" />
                    <div className="activity-pill-body">
                      <div className="activity-pill-label">{activityLabels[a.kind] ?? a.kind}</div>
                      {a.detail && (
                        <div className="activity-pill-detail">{a.detail}</div>
                      )}
                    </div>
                    <span className="activity-pill-time">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: "Asia/Kolkata",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      }).format(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      ) : (
        <Panel title="No branch available">
          <p>No active branch found. Contact an owner to set one up.</p>
        </Panel>
      )}
    </PaddlecraftShell>
  );
}
