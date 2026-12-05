import { tenantAccess } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { dashboardStats } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { ShopToggle } from "./shop-toggle";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import { CustomerInForm } from "./customer-in-form";
import { QueueStatCard } from "./queue-stat-card";
import { SalesPrivacyCard } from "./sales-privacy-card";
import { ExternalLink } from "lucide-react";
import Link from "next/link";

const activityLabels: Record<string, string> = {
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  service_complete: "Service completed",
  queue_adjust: "Queue adjusted",
  page_view: "Public page viewed",
};

function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());
}

export async function PaddlecraftHome({
  tenantId,
  branchId,
}: {
  tenantId: string;
  branchId?: string;
}) {

  const data = await tenantAccess(
    tenantId,
    "dashboard.view",
    false,
    async (tx, ctx) => {
      const branches = await tx.branch.findMany({
        where: {
          tenantId,
          active: true,
          ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          minWaitMinutes: true,
        },
      });

      const selectedBranch =
        branches.find((b) => b.id === branchId) ?? branches[0];
      const stats = selectedBranch
        ? await dashboardStats(db, tenantId, selectedBranch.id)
        : null;

      return {
        ctx,
        branches,
        selectedBranch,
        stats,
        tenantSlug: ctx.tenant.slug,
        tenantName: ctx.tenant.name,
        editable: writable(ctx.tenant),
        canManageShop: can(ctx.role, "settings.manage"),
        minWaitMinutes: selectedBranch?.minWaitMinutes ?? 3,
      };
    },
  );

  const links = paddlecraftLinks(tenantId);
  void links;
  const { selectedBranch, stats, branches } = data;

  const waitMin = (stats?.queueWaiting ?? 0) * data.minWaitMinutes;
  const waitLabel =
    waitMin >= 60
      ? `~${Math.round(waitMin / 60)} hr wait`
      : waitMin > 0
        ? `~${waitMin} min wait`
        : null;

  return (
    <>
      {/* Page heading */}
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1 style={{ fontWeight: 700 }}>{data.tenantName}</h1>
          {/* Single branch: show name as plain text; multi-branch: chips below */}
          {branches.length === 1 && selectedBranch && (
            <p className="pc-branch-label" style={{ marginTop: 2 }}>
              {selectedBranch.name}
            </p>
          )}
        </div>
        <span className="pc-date-badge" aria-hidden="true" suppressHydrationWarning>
          {todayLabel()}
        </span>
      </div>

      {!data.editable && (
        <p className="notice warning">
          Subscription expired — workspace is read-only.
        </p>
      )}

      {/* Branch chips — only shown when multiple branches */}
      {branches.length > 1 && (
        <div className="filter-row">
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-home?branch=${b.id}`}
              className={
                b.id === selectedBranch?.id
                  ? "filter-chip active"
                  : "filter-chip"
              }
            >
              {b.name}
            </Link>
          ))}
        </div>
      )}

      {selectedBranch && stats ? (
        <>
          {/* 1. Shop status */}
          <ShopToggle
            tenantId={tenantId}
            branchId={selectedBranch.id}
            status={stats.shopStatus}
            reopenAt={stats.reopenAt?.toISOString() ?? null}
            closedReason={stats.closedReason}
            canManage={data.canManageShop}
            editable={data.editable}
          />

          {/* 2. Quick actions */}
          <div className="pc-quick-actions">
            <p className="pc-quick-actions-title">Quick actions</p>
            <div className="pc-quick-grid">
              <CustomerInForm
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
              <ServiceCompleteDialog
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
            </div>
          </div>

          {/* 3. Current waiting queue + business statistics */}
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
            <SalesPrivacyCard
              amount={Number(stats.todaySales).toLocaleString("en-AE")}
            />
            <div className="stat">
              <span>Page views</span>
              <strong>{stats.pageViewsToday}</strong>
            </div>
          </div>

          {(stats.queueWaiting > 0 || stats.customersServedToday > 0) && (
            <div className="pc-queue-section">
              <div className="pc-queue-header">
                <span className="pc-queue-title">Live queue</span>
                {waitLabel && (
                  <span className="pc-wait-badge">{waitLabel}</span>
                )}
              </div>
              <p className="pc-queue-summary">
                {stats.queueWaiting} waiting · {stats.customersServedToday}{" "}
                served today
              </p>
            </div>
          )}

          {/* 4. Recent activity — latest 10 */}
          {stats.recentActivity.length > 0 && (
            <div>
              <p
                className="pc-quick-actions-title"
                style={{ marginBottom: 8 }}
              >
                Recent activity
              </p>
              <ul className="activity-list">
                {stats.recentActivity.map((a) => (
                  <li key={a.id} className="activity-pill">
                    <span
                      className="activity-pill-dot"
                      aria-hidden="true"
                    />
                    <div className="activity-pill-body">
                      <div className="activity-pill-label">
                        {activityLabels[a.kind] ?? a.kind}
                      </div>
                      {a.detail && (
                        <div className="activity-pill-detail">
                          {a.detail}
                        </div>
                      )}
                    </div>
                    <span className="activity-pill-time">
                      {fmtTime(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* WaitHere shortcut */}
          <div>
            <p
              className="pc-quick-actions-title"
              style={{ marginBottom: 8 }}
            >
              WaitHere Customer App
            </p>
            <a
              href={`/api/waithere/${data.tenantSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary external"
            >
              View public salon page{" "}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <h2>No branch available</h2>
          </div>
          <p>No active branch found. Contact an owner to set one up.</p>
        </section>
      )}
    </>
  );
}
