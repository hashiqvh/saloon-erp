"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition, useCallback, useState } from "react";
import { Search, X, SlidersHorizontal } from "lucide-react";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "ARRIVED", label: "Arrived" },
  { value: "WAITING", label: "Waiting" },
  { value: "IN_SERVICE", label: "In Service" },
  { value: "PAYMENT_PENDING", label: "Payment Due" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No Show" },
];

export function AppointmentFilters({
  tab,
  search,
  statusFilter,
  dateFilter,
  branchId,
}: {
  tab: string;
  search?: string;
  statusFilter?: string;
  dateFilter?: string;
  branchId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);

  const push = useCallback(
    (updates: Record<string, string | undefined>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      startTransition(() => router.replace(`${pathname}?${next.toString()}`));
    },
    [params, pathname, router],
  );

  const hasFilters = !!(search || statusFilter || dateFilter);
  const activeCount = [search, statusFilter, dateFilter].filter(Boolean).length;

  // Shared filter controls — rendered in both inline and sheet
  const filterControls = (inSheet = false) => (
    <div style={{ display: "flex", flexDirection: inSheet ? "column" : "row", flexWrap: inSheet ? "nowrap" : "wrap", gap: inSheet ? 14 : 10 }}>
      {/* Search */}
      <div style={{ position: "relative", flex: inSheet ? "unset" : "1 1 220px", minWidth: 0 }}>
        <Search
          size={14}
          style={{
            position: "absolute", left: 10, top: "50%",
            transform: "translateY(-50%)", color: "var(--pc-muted, #6B7770)", pointerEvents: "none",
          }}
        />
        <input
          type="search"
          placeholder="Search name or phone…"
          defaultValue={search ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            clearTimeout((window as unknown as Record<string, ReturnType<typeof setTimeout>>)._apptSearchTimer);
            (window as unknown as Record<string, ReturnType<typeof setTimeout>>)._apptSearchTimer = setTimeout(
              () => push({ search: v || undefined }),
              350,
            );
          }}
          style={{
            width: "100%",
            padding: "9px 12px 9px 30px",
            border: "1.5px solid var(--pc-line, rgba(236,228,217,.9))",
            borderRadius: 9,
            fontFamily: "inherit",
            fontSize: 13,
            background: "var(--pc-surface, #fff)",
            color: "var(--pc-text, #17201B)",
            outline: "none",
          }}
        />
      </div>

      {/* Status */}
      <div style={{ flex: inSheet ? "unset" : "0 0 auto" }}>
        {inSheet && <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--pc-muted, #6B7770)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>Status</label>}
        <select
          value={statusFilter ?? ""}
          onChange={(e) => push({ status: e.target.value || undefined })}
          style={{
            width: inSheet ? "100%" : "auto",
            padding: "9px 12px",
            border: "1.5px solid var(--pc-line, rgba(236,228,217,.9))",
            borderRadius: 9,
            fontFamily: "inherit",
            fontSize: 13,
            background: "var(--pc-surface, #fff)",
            color: statusFilter ? "var(--pc-text, #17201B)" : "var(--pc-muted, #6B7770)",
            cursor: "pointer",
          }}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Date (history tab) */}
      {tab === "history" && (
        <div style={{ flex: inSheet ? "unset" : "0 0 auto" }}>
          {inSheet && <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--pc-muted, #6B7770)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>Date</label>}
          <input
            type="date"
            value={dateFilter ?? ""}
            onChange={(e) => push({ date: e.target.value || undefined })}
            style={{
              width: inSheet ? "100%" : "auto",
              padding: "9px 12px",
              border: "1.5px solid var(--pc-line, rgba(236,228,217,.9))",
              borderRadius: 9,
              fontFamily: "inherit",
              fontSize: 13,
              background: "var(--pc-surface, #fff)",
              color: dateFilter ? "var(--pc-text, #17201B)" : "var(--pc-muted, #6B7770)",
              cursor: "pointer",
            }}
          />
        </div>
      )}

      {/* Clear */}
      {hasFilters && (
        <button
          type="button"
          onClick={() => push({ search: undefined, status: undefined, date: undefined })}
          style={{
            display: "flex", alignItems: "center", gap: 5,
            padding: "9px 12px",
            border: "1.5px solid var(--pc-line, rgba(236,228,217,.9))",
            borderRadius: 9,
            fontFamily: "inherit",
            fontSize: 12, fontWeight: 600,
            background: "transparent",
            color: "var(--pc-muted, #6B7770)",
            cursor: "pointer",
            width: inSheet ? "100%" : "auto",
            justifyContent: inSheet ? "center" : "flex-start",
          }}
        >
          <X size={12} />
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop / tablet — inline bar */}
      <div className="pc-filter-inline" style={{ marginBottom: 20 }}>
        {filterControls(false)}
      </div>

      {/* Mobile — FAB button */}
      <button
        type="button"
        className="pc-filter-fab"
        onClick={() => setSheetOpen(true)}
        aria-label={`Filters${hasFilters ? ` (${activeCount} active)` : ""}`}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters
        {hasFilters && (
          <span className="pc-filter-badge" aria-label={`${activeCount} active`}>
            {activeCount}
          </span>
        )}
      </button>

      {/* Mobile — filter bottom sheet */}
      {sheetOpen && (
        <>
          <div
            className="pc-sheet-backdrop"
            onClick={() => setSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            className="pc-filter-sheet pc-sheet"
            role="dialog"
            aria-label="Filter appointments"
            aria-modal="true"
          >
            <div className="pc-sheet-handle" />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 className="pc-sheet-title" style={{ margin: 0 }}>Filter appointments</h3>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close filters"
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--pc-muted, #6B7770)", padding: 4 }}
              >
                <X size={20} />
              </button>
            </div>
            {filterControls(true)}
            <button
              type="button"
              className="pc-sheet-apply fr-btn"
              onClick={() => setSheetOpen(false)}
            >
              Apply filters
            </button>
          </div>
        </>
      )}
    </>
  );
}
