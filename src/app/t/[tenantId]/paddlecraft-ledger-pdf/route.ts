import { NextResponse } from "next/server";
import { tenantAccess } from "@/lib/auth";
import { ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import Decimal from "decimal.js";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await params;
  const url = new URL(req.url);
  const period = url.searchParams.get("period") ?? "all";
  const category = url.searchParams.get("category") ?? "financial";

  try {
    const data = await tenantAccess(
      tenantId,
      "ledger.view",
      false,
      async (tx, ctx) => {
        const branch = await tx.branch.findFirst({
          where: { tenantId, active: true },
          orderBy: { name: "asc" },
        });
        if (!branch) return { ctx, rows: [], branch: null };
        const rows = await ledgerRows(db, tenantId, branch.id, period, category);
        return { ctx, rows, branch };
      },
    );

    const { rows, ctx } = data;
    const total = rows
      .filter((r) => r.kind === "financial" && r.amount)
      .reduce((s, r) => s.plus(r.amount!.toString()), new Decimal(0));

    const fmtDate = (d: Date) =>
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(d);

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${ctx.tenant.name} — Ledger</title>
<style>
  body { font-family: system-ui, sans-serif; color: #111; padding: 32px; font-size: 13px; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .sub { color: #666; margin-bottom: 24px; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; border-bottom: 2px solid #ccc; padding: 6px 8px; font-size: 12px; }
  td { padding: 6px 8px; border-bottom: 1px solid #eee; vertical-align: top; }
  .num { text-align: right; }
  .total { font-weight: 700; border-top: 2px solid #333; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<h1>${ctx.tenant.name}</h1>
<p class="sub">
  ${ctx.tenant.name}<br/>
  Ledger · ${category.charAt(0).toUpperCase() + category.slice(1)} · ${period.charAt(0).toUpperCase() + period.slice(1)}<br/>
  Generated: ${fmtDate(new Date())}
</p>
<table>
  <thead>
    <tr>
      <th>Date &amp; Time</th>
      <th>Description</th>
      ${category !== "activity" ? "<th class=\"num\">Amount</th>" : ""}
    </tr>
  </thead>
  <tbody>
    ${rows
      .map(
        (r) => `<tr>
      <td>${fmtDate(r.createdAt)}</td>
      <td>${r.detail || r.eventKind}</td>
      ${category !== "activity" ? `<td class="num">${r.amount ? `₹${Number(r.amount.toString()).toLocaleString("en-IN")}` : "—"}</td>` : ""}
    </tr>`,
      )
      .join("")}
    ${
      category !== "activity"
        ? `<tr class="total">
      <td colspan="2">Total</td>
      <td class="num">₹${Number(total).toLocaleString("en-IN")}</td>
    </tr>`
        : ""
    }
  </tbody>
</table>
</body>
</html>`;

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="ledger-${period}-${category}.html"`,
      },
    });
  } catch (e: unknown) {
    if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
    return NextResponse.json({ error: "Error generating ledger" }, { status: 500 });
  }
}
