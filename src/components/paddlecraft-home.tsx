import { tenantAccess, requireUser } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { dashboardStats } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { ShopToggle } from "./shop-toggle";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import { CustomerInForm } from "./customer-in-form";
import { QueueStatCard } from "./queue-stat-card";
import { SalesPrivacyCard } from "./sales-privacy-card";
import { ExternalLink } from "lucide-react";

const activityLabels: Record<string, string> = {
  shop_opened:      "Shop opened",
  shop_closed:      "Shop closed",
  customer_in:      "Customer arrived",
  service_complete: "Service completed",
  page_view:        "Public page viewed",
};

function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour:     "2-digit",
    minute:   "2-digit",
    hour12:   true,
  }).format(d);
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day:     "numeric",
    month:   "short",
  }).format(new Date());
}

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

    const selectedBranch = branches.find((b) => b.id === branchId) ?? branches[0];
    const stats = selectedBranch
      ? await dashboardStats(db, tenantId, selectedBranch.id)
      : null;

    return {
      ctx,
      branches,
      selectedBranch,
      stats,
      tenantSlug: ctx.tenant.slug,
      editable:    writable(ctx.tenant),
      canManageShop: can(ctx.role, "settings.manage"),
    };
  });

  const links = paddlecraftLinks(tenantId, data.ctx.role);
  const { selectedBranch, stats, branches } = data;
  const isOpen = stats?.shopStatus === "open";

  /* ── queue entries from recent activity ── */
  const queueItems = stats?.recentActivity
    .filter((a) => a.kind === "customer_in" || a.kind === "service_complete")
    .slice(0, 5) ?? [];

  /* ── estimated wait (3 min per person in queue) ── */
  const waitMin = (stats?.queueWaiting ?? 0) * 3;
  const waitLabel = waitMin >= 60
    ? `~${Math.round(waitMin / 60)} hr wait`
    : waitMin > 0
      ? `~${waitMin} min wait`
      : null;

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
      {/* ── Page heading ── */}
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1>Salon dashboard</h1>
        </div>
        <span className="pc-date-badge" aria-hidden="true">{todayLabel()}</span>
      </div>

      {/* ── Branch / location label ── */}
      {selectedBranch && (
        <p className="pc-branch-label">{selectedBranch.name}</p>
      )}

      {!data.editable && (
        <p className="notice warning">Subscription expired — workspace is read-only.</p>
      )}

      {/* ── Branch selector chips ── */}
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
          {/* ── Shop status card ── */}
          <ShopToggle
            tenantId={tenantId}
            branchId={selectedBranch.id}
            status={stats.shopStatus}
            reopenAt={stats.reopenAt?.toISOString() ?? null}
            closedReason={stats.closedReason}
            canManage={data.canManageShop}
            editable={data.editable}
          />

          {/* ── Stat cards ── */}
          <div className="stats">
            <QueueStatCard
              tenantId={tenantId}
              branchId={selectedBranch.id}
              queueWaiting={stats.queueWaiting}
              editable={data.editable}
            />
            <div className="stat">
              <span>Served today</span>
              <strong>{stats.customersServedToday}</strong>
            </div>
            <SalesPrivacyCard amount={Number(stats.todaySales).toLocaleString("en-IN")} />
            <div className="stat">
              <span>Page views</span>
              <strong>{stats.pageViewsToday}</strong>
            </div>
          </div>

          {/* ── Quick actions ── */}
          <div className="pc-quick-actions">
            <p className="pc-quick-actions-title">Quick actions</p>
            <div className="pc-quick-grid">
              {/* Customer In — inline form so we can style button freely */}
              <CustomerInForm
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />

              {/* Service Complete */}
              <ServiceCompleteDialog
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
            </div>
          </div>

          {/* ── Live queue ── */}
          {(stats.queueWaiting > 0 || stats.customersServedToday > 0) && (
            <div className="pc-queue-section">
              <div className="pc-queue-header">
                <span className="pc-queue-title">Live queue</span>
                {waitLabel && <span className="pc-wait-badge">{waitLabel}</span>}
              </div>
              <p className="pc-queue-summary">
                {stats.queueWaiting} waiting · {stats.customersServedToday} in service
              </p>
              {queueItems.length > 0 && (
                <ul className="pc-queue-list">
                  {queueItems.map((a) => (
                    <li key={a.id} className="pc-queue-item">
                      <div className="pc-queue-item-name">
                        {a.kind === "customer_in" ? "Walk-in arrived" : "Service completed"}
                        {a.detail ? ` · ${a.detail}` : ""}
                      </div>
                      <div className="pc-queue-item-meta">
                        {fmtTime(a.createdAt)} · {a.kind === "service_complete" ? "Completed" : "In service"}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* ── Recent activity ── */}
          {stats.recentActivity.length > 0 && (
            <div>
              <p className="pc-quick-actions-title" style={{ marginBottom: 8 }}>Recent activity</p>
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
                    <span className="activity-pill-time">{fmtTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ── WaitHere shortcut ── */}
          <div>
            <p className="pc-quick-actions-title" style={{ marginBottom: 8 }}>WaitHere Customer App</p>
            <a
              href={`/api/waithere/${data.tenantSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary external pc-shell"
            >
              View public salon page <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head"><h2>No branch available</h2></div>
          <p>No active branch found. Contact an owner to set one up.</p>
        </section>
      )}
    </PaddlecraftShell>
  );
}
