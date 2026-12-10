"use client";
import { useCallback, useTransition } from "react";

interface LedgerRow {
  id: string;
  createdAt: string; // ISO string (serialized from Date)
  eventKind: string;
  detail: string;
  kind: "financial" | "activity";
  amount: string | null;
}

interface Props {
  rows: LedgerRow[];
  tenantName: string;
  period: string;
  category: string;
}

const kindLabel: Record<string, string> = {
  service_complete: "Service completed",
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  queue_adjust: "Bookings adjustment",
  page_view: "Page viewed",
};

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function LedgerPdfButton({ rows, tenantName, period, category }: Props) {
  const [pending, startTransition] = useTransition();

  const handleDownload = useCallback(() => {
    startTransition(async () => {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      // Header
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(tenantName, 14, 18);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100);
      doc.text(
        `Ledger · ${category.charAt(0).toUpperCase() + category.slice(1)} · ${period.charAt(0).toUpperCase() + period.slice(1)}`,
        14,
        25,
      );
      doc.text(`Generated: ${fmtDate(new Date().toISOString())}`, 14, 30);

      // Table
      const showAmount = category !== "activity";
      const head = showAmount
        ? [["Date & Time", "Description", "Amount (₹)"]]
        : [["Date & Time", "Description"]];

      const body = rows.map((r) => {
        const desc = kindLabel[r.eventKind] ?? r.eventKind;
        const detail = r.detail ? `${desc}\n${r.detail}` : desc;
        const row = [fmtDate(r.createdAt), detail];
        if (showAmount) {
          row.push(r.amount ? `₹${Number(r.amount).toLocaleString("en-IN")}` : "—");
        }
        return row;
      });

      // Financial total
      if (showAmount) {
        const total = rows
          .filter((r) => r.kind === "financial" && r.amount)
          .reduce((s, r) => s + Number(r.amount), 0);
        body.push(["", "Total", `₹${total.toLocaleString("en-IN")}`]);
      }

      autoTable(doc, {
        head,
        body,
        startY: 36,
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [52, 54, 58], textColor: 255, fontStyle: "bold" },
        columnStyles: showAmount ? { 2: { halign: "right" } } : {},
        didParseCell(data) {
          // Bold the total row
          if (showAmount && data.row.index === body.length - 1) {
            data.cell.styles.fontStyle = "bold";
          }
        },
      });

      doc.save(`ledger-${period}-${category}.pdf`);
    });
  }, [rows, tenantName, period, category]);

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={pending}
      className="secondary"
      style={{ fontSize: 13, padding: "8px 14px" }}
    >
      {pending ? "Generating…" : "↓ PDF"}
    </button>
  );
}
